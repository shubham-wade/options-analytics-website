import { evaluateAlerts, type HoldingQuote } from "@/lib/holdings/alerts";
import type { EquityHolding } from "@/lib/kite/equity-holdings";
import type { HoldingNote } from "@/lib/holdings/notes";
import type { StockAlert, StockFile } from "@/lib/stocks/types";

export interface HoldingContext {
  pe: number | null;
  newsTitles: string[];
  results: { date: string; title: string }[];
  dividends: { exDate: string }[];
}

export interface HoldingRow {
  symbol: string;
  exchange: "NSE" | "BSE";
  quantity: number;
  averagePrice: number | null;
  last: number | null;
  pnl: number | null;
  changePercent: number | null;
  pe: number | null;
  saved: boolean;
  comment: string;
  alerts: StockAlert[];
  fires: { id: string; text: string }[];
  quote: HoldingQuote;
}

export function contextFromStock(file: StockFile | null): HoldingContext | null {
  const snap = file?.snapshots[file.snapshots.length - 1] ?? null;
  if (!snap) return null;
  return {
    pe: snap.fundamentals.pe ?? null,
    newsTitles: (snap.news ?? []).map((item) => item.title),
    results: (snap.results ?? []).map((item) => ({ date: item.date, title: item.title })),
    dividends: (snap.dividends ?? []).map((item) => ({ exDate: item.exDate })),
  };
}

export function holdingRow(holding: EquityHolding, note: HoldingNote | null, context: HoldingContext | null, today: string): HoldingRow {
  const quote: HoldingQuote = {
    last: holding.lastPrice,
    pe: context?.pe ?? null,
    newsTitles: context?.newsTitles ?? [],
    results: context?.results ?? [],
    dividends: context?.dividends ?? [],
  };
  const alerts = note?.alerts ?? [];
  return {
    symbol: holding.symbol,
    exchange: holding.exchange,
    quantity: holding.quantity,
    averagePrice: holding.averagePrice,
    last: quote.last,
    pnl: holding.pnl,
    changePercent: holding.dayChangePercent,
    pe: quote.pe,
    saved: context != null,
    comment: note?.comment ?? "",
    alerts,
    fires: evaluateAlerts(alerts, quote, today),
    quote,
  };
}

export function sortHoldings(rows: HoldingRow[]): HoldingRow[] {
  return [...rows].sort((left, right) => {
    const fired = Number(right.fires.length > 0) - Number(left.fires.length > 0);
    if (fired !== 0) return fired;
    return left.symbol.localeCompare(right.symbol);
  });
}
