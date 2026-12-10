"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LabHeader } from "@/components/dashboard/lab-header";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatInr, formatNumber, formatSigned, pnlClass } from "@/lib/format";
import { alertLabel, evaluateAlerts, type AlertFire } from "@/lib/holdings/alerts";
import { sortHoldings, type HoldingRow } from "@/lib/holdings/view";
import type { StockAlert, StockAlertKind } from "@/lib/stocks/types";

const KINDS: { id: StockAlertKind; label: string }[] = [
  { id: "drop", label: "Down from today's price" },
  { id: "rise", label: "Up from today's price" },
  { id: "pe-below", label: "P/E at or below" },
  { id: "pe-above", label: "P/E at or above" },
  { id: "news", label: "Headline, result, or dividend" },
];

export function HoldingsDesk() {
  const [today, setToday] = useState("");
  const [account, setAccount] = useState<string | null>(null);
  const [connected, setConnected] = useState(true);
  const [rows, setRows] = useState<HoldingRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [kind, setKind] = useState<Record<string, StockAlertKind>>({});
  const [level, setLevel] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  function load() {
    setError(null);
    void fetch("/api/holdings", { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json()) as {
          error?: string;
          today?: string;
          account?: { number?: number; userName?: string };
          rows?: HoldingRow[];
        };
        if (response.status === 401) {
          setConnected(false);
          setRows([]);
          return;
        }
        if (!response.ok) {
          setError(body.error ?? "The holdings could not be loaded.");
          setRows([]);
          return;
        }
        setConnected(true);
        setToday(body.today ?? "");
        setAccount(body.account?.userName ? `User ${body.account.number} · ${body.account.userName}` : null);
        setRows(body.rows ?? []);
      })
      .catch(() => {
        setError("The holdings could not be loaded.");
        setRows([]);
      });
  }

  useEffect(() => {
    load();
  }, []);

  const firing = rows?.filter((row) => row.fires.length > 0).length ?? 0;

  function replace(symbol: string, alerts: StockAlert[], comment?: string) {
    setRows((current) =>
      sortHoldings(
        (current ?? []).map((row) => {
          if (row.symbol !== symbol) return row;
          const next = { ...row, alerts, fires: evaluateAlerts(alerts, row.quote, today) };
          if (comment !== undefined) next.comment = comment;
          return next;
        }),
      ),
    );
  }

  async function saveComment(row: HoldingRow) {
    const text = drafts[row.symbol] ?? row.comment;
    if (text === row.comment) return;
    setBusy(row.symbol);
    setError(null);
    try {
      const response = await fetch(`/api/holdings/${encodeURIComponent(row.symbol)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment: text }),
      });
      const body = (await response.json()) as { error?: string; alerts?: StockAlert[]; comment?: string };
      if (!response.ok) {
        setError(body.error ?? "The note could not be saved.");
        return;
      }
      replace(row.symbol, body.alerts ?? row.alerts, body.comment ?? "");
      setDrafts((current) => {
        const next = { ...current };
        delete next[row.symbol];
        return next;
      });
    } catch {
      setError("The note could not be saved.");
    } finally {
      setBusy(null);
    }
  }

  async function changeAlert(row: HoldingRow, alerts: { add?: { kind: StockAlertKind; percent?: number; pe?: number }; remove?: string; anchorPrice?: number | null }) {
    setBusy(row.symbol);
    setError(null);
    try {
      const response = await fetch(`/api/holdings/${encodeURIComponent(row.symbol)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alerts: alerts.remove ? { remove: alerts.remove } : { add: alerts.add },
          anchorPrice: alerts.anchorPrice,
        }),
      });
      const body = (await response.json()) as { error?: string; alerts?: StockAlert[] };
      if (!response.ok) {
        setError(body.error ?? "The alert could not be saved.");
        return;
      }
      replace(row.symbol, body.alerts ?? []);
    } catch {
      setError("The alert could not be saved.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="holdings-desk">
      <LabHeader kicker="Holdings" live={false}>
        <ThemeToggle />
        <Button variant="outline" size="sm" asChild>
          <Link href="/">Dashboard</Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/stocks">Stocks</Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/paper">Paper</Link>
        </Button>
        <Button variant="outline" size="sm" disabled={rows === null} onClick={load}>
          Refresh
        </Button>
      </LabHeader>
      <main className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-6 md:px-6">
        <p className="max-w-3xl text-sm text-muted-foreground">
          {account ? `${account}. ` : ""}
          Equity holdings from the selected Zerodha login. Quantity, average, last, day move, and P&amp;L come from that holdings book. A price rule uses the print at the moment you set it, and the row highlights when a later print crosses that level. P/E and headlines come from the saved stock file when that symbol is already saved. A result or dividend inside the next 14 days highlights a news rule. The note stays on this desk for the next time you look.
        </p>
        {firing > 0 ? (
          <p className="text-sm font-medium text-amber-700 dark:text-amber-300" aria-live="polite">
            {firing === 1 ? "1 stock is outside a level you set." : `${firing} stocks are outside a level you set.`}
          </p>
        ) : null}
        {error ? <p className="text-sm text-rose-600 dark:text-rose-300">{error}</p> : null}
        {rows === null ? (
          <p className="text-sm text-muted-foreground">Loading Zerodha holdings.</p>
        ) : !connected ? (
          <p className="text-sm text-muted-foreground">
            Connect Zerodha to load the equity holdings on this login.{" "}
            <a href="/api/kite/login" className="underline">Connect Zerodha</a>
          </p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">This login has no equity holdings.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Stock</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Avg</TableHead>
                <TableHead className="text-right">Last</TableHead>
                <TableHead className="text-right">Day</TableHead>
                <TableHead className="text-right">P&amp;L</TableHead>
                <TableHead className="text-right">P/E</TableHead>
                <TableHead>Alerts</TableHead>
                <TableHead className="min-w-[16rem]">Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <HoldingLine
                  key={row.symbol}
                  row={row}
                  busy={busy === row.symbol}
                  comment={drafts[row.symbol] ?? row.comment}
                  kind={kind[row.symbol] ?? "drop"}
                  level={level[row.symbol] ?? "10"}
                  onComment={(text) => setDrafts((current) => ({ ...current, [row.symbol]: text }))}
                  onCommentBlur={() => void saveComment(row)}
                  onKind={(next) => setKind((current) => ({ ...current, [row.symbol]: next }))}
                  onLevel={(next) => setLevel((current) => ({ ...current, [row.symbol]: next }))}
                  onAdd={() => {
                    const selected = kind[row.symbol] ?? "drop";
                    const number = Number(level[row.symbol] ?? "10");
                    const add =
                      selected === "news"
                        ? { kind: selected }
                        : selected === "pe-below" || selected === "pe-above"
                          ? { kind: selected, pe: number }
                          : { kind: selected, percent: number };
                    void changeAlert(row, { add, anchorPrice: row.last });
                  }}
                  onRemove={(id) => void changeAlert(row, { remove: id })}
                />
              ))}
            </TableBody>
          </Table>
        )}
      </main>
    </div>
  );
}

function HoldingLine({
  row,
  busy,
  comment,
  kind,
  level,
  onComment,
  onCommentBlur,
  onKind,
  onLevel,
  onAdd,
  onRemove,
}: {
  row: HoldingRow;
  busy: boolean;
  comment: string;
  kind: StockAlertKind;
  level: string;
  onComment: (text: string) => void;
  onCommentBlur: () => void;
  onKind: (kind: StockAlertKind) => void;
  onLevel: (level: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  const fired = row.fires.length > 0;
  return (
    <TableRow className={fired ? "bg-amber-500/10" : undefined}>
      <TableCell className="align-top">
        <a href={`https://www.screener.in/company/${row.symbol}/`} className="font-medium underline-offset-2 hover:underline" target="_blank" rel="noreferrer">
          {row.symbol}
        </a>
        <div className="text-xs text-muted-foreground">{row.exchange}{row.saved ? "" : " · not saved"}</div>
        <FireList fires={row.fires} />
      </TableCell>
      <TableCell className="align-top text-right font-mono tabular">{formatNumber(row.quantity, 0)}</TableCell>
      <TableCell className="align-top text-right font-mono tabular">{formatNumber(row.averagePrice)}</TableCell>
      <TableCell className="align-top text-right font-mono tabular">{formatNumber(row.last)}</TableCell>
      <TableCell className={`align-top text-right font-mono tabular ${pnlClass(row.changePercent)}`}>
        {row.changePercent == null ? "—" : `${formatSigned(row.changePercent, 2)}%`}
      </TableCell>
      <TableCell className={`align-top text-right font-mono tabular ${pnlClass(row.pnl)}`}>{formatInr(row.pnl, 0)}</TableCell>
      <TableCell className="align-top text-right font-mono tabular">{formatNumber(row.pe)}</TableCell>
      <TableCell className="align-top">
        <div className="flex max-w-md flex-col gap-2">
          {row.alerts.length === 0 ? <p className="text-xs text-muted-foreground">No alert set.</p> : null}
          <ul className="flex flex-col gap-1">
            {row.alerts.map((alert) => (
              <li key={alert.id} className="flex items-center justify-between gap-2 text-xs">
                <span>{alertLabel(alert)}</span>
                <button type="button" className="text-muted-foreground underline-offset-2 hover:underline" disabled={busy} onClick={() => onRemove(alert.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-1">
            <select
              aria-label={`Alert type for ${row.symbol}`}
              value={kind}
              onChange={(event) => onKind(event.target.value as StockAlertKind)}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              {KINDS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            {kind === "news" ? null : (
              <input
                aria-label={kind.startsWith("pe") ? `P/E level for ${row.symbol}` : `Percent move for ${row.symbol}`}
                value={level}
                onChange={(event) => onLevel(event.target.value)}
                inputMode="decimal"
                className="h-8 w-16 rounded-md border border-input bg-background px-2 text-xs"
              />
            )}
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onAdd}>
              Set
            </Button>
          </div>
        </div>
      </TableCell>
      <TableCell className="align-top">
        <Textarea
          aria-label={`Notes for ${row.symbol}`}
          value={comment}
          onChange={(event) => onComment(event.target.value)}
          onBlur={onCommentBlur}
          placeholder="What to check next time"
          className="min-h-[72px] text-xs"
        />
      </TableCell>
    </TableRow>
  );
}

function FireList({ fires }: { fires: AlertFire[] }) {
  if (fires.length === 0) return null;
  return (
    <ul className="mt-1 max-w-[16rem] space-y-1">
      {fires.map((fire) => (
        <li key={fire.id} className="text-xs font-medium text-amber-700 dark:text-amber-300">
          {fire.text}
        </li>
      ))}
    </ul>
  );
}
