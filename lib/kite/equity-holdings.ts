/** One equity line from Kite's holdings call. Quantity is the net holding Zerodha reports. */
export interface EquityHolding {
  symbol: string;
  exchange: "NSE" | "BSE";
  quantity: number;
  averagePrice: number | null;
  lastPrice: number | null;
  closePrice: number | null;
  pnl: number | null;
  dayChangePercent: number | null;
}

export interface KiteHoldingInput {
  tradingsymbol?: unknown;
  exchange?: unknown;
  quantity?: unknown;
  average_price?: unknown;
  last_price?: unknown;
  close_price?: unknown;
  pnl?: unknown;
  day_change_percentage?: unknown;
}

function finite(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(number) ? number : null;
}

/**
 * NSE and BSE delivery holdings with a positive quantity.
 * When the same symbol is listed on both, the NSE line is kept.
 */
export function selectEquityHoldings(rows: KiteHoldingInput[]): EquityHolding[] {
  const bySymbol = new Map<string, EquityHolding>();
  for (const row of rows) {
    const symbol = typeof row.tradingsymbol === "string" ? row.tradingsymbol.trim().toUpperCase() : "";
    const exchange = typeof row.exchange === "string" ? row.exchange.trim().toUpperCase() : "";
    if (!symbol || (exchange !== "NSE" && exchange !== "BSE")) continue;
    const quantity = finite(row.quantity);
    if (quantity == null || quantity <= 0) continue;
    const next: EquityHolding = {
      symbol,
      exchange,
      quantity,
      averagePrice: finite(row.average_price),
      lastPrice: finite(row.last_price),
      closePrice: finite(row.close_price),
      pnl: finite(row.pnl),
      dayChangePercent: finite(row.day_change_percentage),
    };
    const existing = bySymbol.get(symbol);
    if (!existing || (existing.exchange !== "NSE" && exchange === "NSE")) bySymbol.set(symbol, next);
  }
  return [...bySymbol.values()].sort((left, right) => left.symbol.localeCompare(right.symbol));
}
