"use client";

import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useChartColors } from "@/components/dashboard/charts";
import { Section } from "@/components/dashboard/section";
import { formatLakh } from "@/lib/format";
import { CAPITAL_BASE_LAKH, NSE_HOLIDAYS, SEASON_START, buildDailySeries, movedSince, progressSummary, signedProgressSeries, type SignedPnlPoint } from "@/lib/pnl/daily";

const ACCOUNT_STROKE = { NW0560: "#38bdf8", SG3752: "#f59e0b" } as const;

type PnlChartPoint = SignedPnlPoint & { NW0560: number | null; SG3752: number | null };
type PnlBook = {
  daily: Record<string, number>;
  accounts: Record<string, { NW0560: number; SG3752: number }>;
  adjustments: Record<string, number>;
  notes: Record<string, string>;
};

const BROWSER_KEYS = ["nrl-daily-pnl", "nrl-cumulative-pnl", "nrl-cumulative-pnl-lakh"];

function SignDot({
  cx,
  cy,
  payload,
  series,
  fill,
}: {
  cx?: number;
  cy?: number;
  payload?: SignedPnlPoint;
  series: "loss" | "gain";
  fill: string;
}) {
  const value = payload?.[series];
  const showLoss = series === "loss" && value != null && value < 0;
  const showGain = series === "gain" && value != null && value >= 0 && !payload?.crossing;
  if (cx == null || cy == null || (!showLoss && !showGain)) return <g />;
  return <circle cx={cx} cy={cy} r={3} fill={fill} />;
}

const ADJUSTMENT_MARK = "#f59e0b";

function CapitalDot({ cx, cy, payload, fill }: { cx?: number; cy?: number; payload?: SignedPnlPoint; fill: string }) {
  if (cx == null || cy == null || payload?.capital == null || payload.crossing) return <g />;
  if (payload.adjustment == null && payload.salary == null) return <circle cx={cx} cy={cy} r={2.5} fill={fill} />;
  const label = formatLakh(payload.adjustment ?? payload.salary);
  const note = [payload.adjustmentNote, payload.salary != null ? "Salary" : null].filter(Boolean).join(" · ");
  return (
    <g>
      <circle cx={cx} cy={cy} r={8} fill="none" stroke={ADJUSTMENT_MARK} strokeWidth={2} />
      <circle cx={cx} cy={cy} r={3.5} fill={ADJUSTMENT_MARK} />
      {note ? (
        <text x={cx} y={cy - 28} textAnchor="middle" fill={ADJUSTMENT_MARK} fontSize={11}>
          {note}
        </text>
      ) : null}
      <text x={cx} y={cy - 14} textAnchor="middle" fill={ADJUSTMENT_MARK} fontSize={11}>
        {label}
      </text>
    </g>
  );
}

function ChangeChip({ label, change }: { label: string; change: number | null }) {
  if (change == null) return null;
  const tone =
    change > 0
      ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
      : change < 0
        ? "bg-rose-500/15 text-rose-800 dark:text-rose-200"
        : "bg-muted text-muted-foreground";
  return (
    <span className={`inline-flex items-baseline gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium ${tone}`}>
      <span className="text-[11px] font-normal uppercase tracking-wide opacity-80">Since 1 Oct</span>
      <span>{label}</span>
      <span>{formatLakh(change)}</span>
    </span>
  );
}

function monthLabel(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function DailyPnlChart() {
  const colors = useChartColors();
  const [book, setBook] = useState<PnlBook | null>(null);
  const [pnlError, setPnlError] = useState<string | null>(null);

  useEffect(() => {
    for (const key of BROWSER_KEYS) window.localStorage.removeItem(key);
    let cancelled = false;
    void fetch("/api/pnl", { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json()) as Partial<PnlBook> & { error?: string };
        if (cancelled) return;
        if (!response.ok) {
          setPnlError(body.error ?? "P&L could not be loaded.");
          return;
        }
        setBook({
          daily: body.daily ?? {},
          accounts: body.accounts ?? {},
          adjustments: body.adjustments ?? {},
          notes: body.notes ?? {},
        });
      })
      .catch(() => {
        if (!cancelled) setPnlError("P&L could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const points = useMemo(() => buildDailySeries(book?.daily ?? {}), [book]);
  const signed = useMemo(
    () => signedProgressSeries(points, book?.adjustments ?? {}, book?.notes ?? {}),
    [points, book],
  );
  const chart = useMemo<PnlChartPoint[]>(
    () =>
      signed.map((point) => ({
        ...point,
        NW0560: point.crossing ? null : (book?.accounts[point.date]?.NW0560 ?? null),
        SG3752: point.crossing ? null : (book?.accounts[point.date]?.SG3752 ?? null),
      })),
    [signed, book],
  );
  const summary = progressSummary(points);
  const latestSplit = Object.keys(book?.accounts ?? {}).sort().at(-1);
  const latestAccounts = latestSplit ? book?.accounts[latestSplit] : null;
  const openingAccounts = book?.accounts[SEASON_START] ?? null;
  const accountChange = {
    NW0560: movedSince(latestAccounts?.NW0560, openingAccounts?.NW0560),
    SG3752: movedSince(latestAccounts?.SG3752, openingAccounts?.SG3752),
  };
  const openingCapital = signed.find((point) => point.date === SEASON_START && !point.crossing)?.capital ?? null;
  const latestCapital = [...signed].reverse().find((point) => point.capital != null)?.capital ?? null;
  const capitalChange = movedSince(latestCapital, openingCapital);
  const monthTicks = points
    .filter((point, index) => index === 0 || point.date.slice(0, 7) !== points[index - 1]?.date.slice(0, 7))
    .map((point) => point.date);

  const capitalPoints = signed.filter((point) => !point.crossing);
  const xTicks = monthTicks.map((date) => points.findIndex((point) => point.date === date));

  if (pnlError || !book) {
    return <p className="text-sm text-muted-foreground">{pnlError ?? "Loading P&L."}</p>;
  }

  return (
    <>
      <Section
        title={
          <>
            P&L since 1 Apr
            <span className={summary.latest != null && summary.latest < 0 ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}>
              {summary.latest == null ? "" : ` · ${formatLakh(summary.latest)}`}
            </span>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <ChangeChip label="Combined" change={summary.change} />
          <ChangeChip label="NW0560" change={accountChange.NW0560} />
          <ChangeChip label="SG3752" change={accountChange.SG3752} />
        </div>
        {latestAccounts ? (
          <p className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <span className="text-sky-700 dark:text-sky-300">NW0560 {formatLakh(latestAccounts.NW0560)}</span>
            <span className="text-amber-700 dark:text-amber-300">SG3752 {formatLakh(latestAccounts.SG3752)}</span>
          </p>
        ) : null}
        <div className="h-72 w-full" role="img" aria-label="Cumulative profit and loss from 1 April, in lakhs, for NW0560, SG3752, and their sum, plotted from 1 October to 31 March">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={colors.grid} vertical={false} />
              <XAxis
                dataKey="x"
                type="number"
                domain={[0, Math.max(points.length - 1, 0)]}
                ticks={xTicks}
                tickFormatter={(value) => monthLabel(points[Number(value)]?.date ?? "")}
                stroke={colors.axis}
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke={colors.axis}
                fontSize={12}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(value) => formatLakh(Number(value), 0)}
                domain={[(dataMin: number) => dataMin - 2, (dataMax: number) => dataMax + 2]}
              />
              <Tooltip
                content={({ active, payload }) => {
                  const point = payload?.[0]?.payload as PnlChartPoint | undefined;
                  if (!active || !point || point.crossing) return null;
                  return (
                    <div style={{ ...colors.tooltip, padding: "8px 10px" }}>
                      <div>{monthLabel(point.date)}</div>
                      <div>{point.pnl == null ? "Not entered" : `Total ${formatLakh(point.pnl)}`}</div>
                      {point.NW0560 != null ? <div style={{ color: ACCOUNT_STROKE.NW0560 }}>NW0560 {formatLakh(point.NW0560)}</div> : null}
                      {point.SG3752 != null ? <div style={{ color: ACCOUNT_STROKE.SG3752 }}>SG3752 {formatLakh(point.SG3752)}</div> : null}
                    </div>
                  );
                }}
              />
              <ReferenceLine y={0} stroke={colors.zero} />
              <Line type="linear" dataKey="NW0560" name="NW0560" stroke={ACCOUNT_STROKE.NW0560} strokeWidth={2} dot={{ r: 2, fill: ACCOUNT_STROKE.NW0560 }} connectNulls={false} isAnimationActive={false} />
              <Line type="linear" dataKey="SG3752" name="SG3752" stroke={ACCOUNT_STROKE.SG3752} strokeWidth={2} dot={{ r: 2, fill: ACCOUNT_STROKE.SG3752 }} connectNulls={false} isAnimationActive={false} />
              <Line
                type="linear"
                dataKey="loss"
                name="loss"
                stroke={colors.loss}
                strokeWidth={2}
                dot={<SignDot series="loss" fill={colors.loss} />}
                activeDot={{ r: 4, fill: colors.loss }}
                connectNulls={false}
                isAnimationActive={false}
              />
              <Line
                type="linear"
                dataKey="gain"
                name="gain"
                stroke={colors.gain}
                strokeWidth={2}
                dot={<SignDot series="gain" fill={colors.gain} />}
                activeDot={{ r: 4, fill: colors.gain }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Each point is the total P&L from 1 April, in ₹ lakhs, not that day’s result. The sky line is NW0560 and the amber line is SG3752. The red line is their sum. Weekdays from 1 Oct through 31 Mar. {summary.count} days filled. NSE holidays already removed:{" "}
          {Object.entries(NSE_HOLIDAYS)
            .map(([day, name]) => `${monthLabel(day)} ${name}`)
            .join(", ")}
          . The 2027 festival list is not published yet.
        </p>
      </Section>

      <Section title={<>Capital{latestCapital == null ? "" : ` · ${formatLakh(latestCapital)}`}</>}>
        <div className="mb-3 flex flex-wrap gap-2">
          <ChangeChip label="Capital" change={capitalChange} />
        </div>
        <div className="h-72 w-full" role="img" aria-label="Capital in lakhs, plotted from 1 October to 31 March">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={capitalPoints} margin={{ top: 36, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={colors.grid} vertical={false} />
              <XAxis
                dataKey="x"
                type="number"
                domain={[0, Math.max(points.length - 1, 0)]}
                ticks={xTicks}
                tickFormatter={(value) => monthLabel(points[Number(value)]?.date ?? "")}
                stroke={colors.axis}
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke={colors.capital}
                fontSize={12}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(value) => formatLakh(Number(value), 0)}
                domain={[(dataMin: number) => dataMin - 2, (dataMax: number) => dataMax + 2]}
              />
              <Tooltip
                content={({ active, payload }) => {
                  const point = payload?.[0]?.payload as SignedPnlPoint | undefined;
                  if (!active || !point || point.capital == null) return null;
                  return (
                    <div style={{ ...colors.tooltip, padding: "8px 10px" }}>
                      <div>{monthLabel(point.date)}</div>
                      <div style={{ color: colors.capital }}>{formatLakh(point.capital)}</div>
                      {point.adjustment != null ? <div>Adjusted {formatLakh(point.adjustment)}</div> : null}
                      {point.adjustmentNote ? <div>{point.adjustmentNote}</div> : null}
                      {point.salary != null ? <div>Salary {formatLakh(point.salary)}</div> : null}
                    </div>
                  );
                }}
              />
              <Line
                type="linear"
                dataKey="capital"
                name="Capital"
                stroke={colors.capital}
                strokeWidth={2}
                dot={<CapitalDot fill={colors.capital} />}
                activeDot={<CapitalDot fill={colors.capital} />}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          The base is {formatLakh(CAPITAL_BASE_LAKH)} on 2 Nov, and every other day moves by the P&L change since that day. October is 7.40 lower and November is 3.70 lower, because that salary was already inside those months. An amount added or removed on a day stays in the total, and the next P&L change still moves that total. That day is marked on the line.
          {signed
            .filter((point) => point.adjustmentNote)
            .map((point) => (
              <span key={point.date}>
                {" "}
                On {monthLabel(point.date)}, {formatLakh(point.adjustment)} is marked {point.adjustmentNote}.
              </span>
            ))}
          {signed
            .filter((point) => point.salary != null)
            .map((point) => (
              <span key={`salary-${point.date}`}>
                {" "}
                On {monthLabel(point.date)}, {formatLakh(point.salary)} is marked Salary.
              </span>
            ))}
        </p>
      </Section>
    </>
  );
}
