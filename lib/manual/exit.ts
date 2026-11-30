import { markedFromClosePnl, positionPnl } from "@/lib/pricing/pnl";
import { istParts } from "@/lib/time";

export interface ManualExit {
  id: string;
  symbol: string;
  quantity: number;
  average: number | null;
  exitPrice: number;
  previousClose: number | null;
  exitedAt: string;
}

export function parseExitPrice(text: string): number | null {
  const value = Number(text.trim().replace("−", "-"));
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

/** Trade P&L is the exit against the average. Day P&L is the exit against the previous close captured then. */
export function manualExitPnl(exit: Pick<ManualExit, "quantity" | "average" | "exitPrice" | "previousClose">): {
  trade: number | null;
  day: number | null;
} {
  return {
    trade: positionPnl({
      quantity: exit.quantity,
      multiplier: 1,
      entryPremium: exit.average,
      exitPremium: exit.exitPrice,
      currentPremium: exit.exitPrice,
    }).tradePnl,
    day: markedFromClosePnl(exit.quantity, exit.exitPrice, exit.previousClose),
  };
}

export function exitOnIstDay(exitedAt: string, now: Date): boolean {
  const exited = new Date(exitedAt);
  if (Number.isNaN(exited.getTime())) return false;
  const left = istParts(exited);
  const right = istParts(now);
  return left.year === right.year && left.month === right.month && left.day === right.day;
}

export function parseStoredExits(value: unknown): ManualExit[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Partial<ManualExit>;
    if (typeof row.id !== "string" || typeof row.symbol !== "string" || typeof row.exitedAt !== "string") return [];
    if (typeof row.quantity !== "number" || !Number.isFinite(row.quantity) || row.quantity === 0) return [];
    if (typeof row.exitPrice !== "number" || !Number.isFinite(row.exitPrice) || row.exitPrice <= 0) return [];
    const average = positiveOrNull(row.average);
    if (row.average != null && average === null) return [];
    const previousClose = positiveOrNull(row.previousClose);
    if (row.previousClose != null && previousClose === null) return [];
    return [
      {
        id: row.id,
        symbol: row.symbol,
        quantity: row.quantity,
        average,
        exitPrice: row.exitPrice,
        previousClose,
        exitedAt: row.exitedAt,
      },
    ];
  });
}

function positiveOrNull(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return value;
}
