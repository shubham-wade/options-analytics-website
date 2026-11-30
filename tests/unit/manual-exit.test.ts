import { describe, expect, it } from "vitest";
import { exitOnIstDay, manualExitPnl, parseExitPrice, parseStoredExits } from "@/lib/manual/exit";
import { istWallTimeToUtc } from "@/lib/time";

describe("manual exit", () => {
  it("books a short at the typed exit, not a later live price", () => {
    const pnl = manualExitPnl({ quantity: -650, average: 120, exitPrice: 90, previousClose: 110 });
    expect(pnl.trade).toBe(-650 * (90 - 120));
    expect(pnl.day).toBe(-650 * (90 - 110));
  });

  it("leaves trade P&L blank when the average is missing", () => {
    const pnl = manualExitPnl({ quantity: 75, average: null, exitPrice: 40, previousClose: 50 });
    expect(pnl.trade).toBeNull();
    expect(pnl.day).toBe(75 * (40 - 50));
  });

  it("rejects a blank or non-positive exit price", () => {
    expect(parseExitPrice("")).toBeNull();
    expect(parseExitPrice("0")).toBeNull();
    expect(parseExitPrice("−12.5")).toBeNull();
    expect(parseExitPrice("12.5")).toBe(12.5);
  });

  it("counts an exit in the day's total only on the IST day it was marked", () => {
    const now = istWallTimeToUtc(2026, 10, 27, 12, 0, 0);
    expect(exitOnIstDay(istWallTimeToUtc(2026, 10, 27, 11, 0, 0).toISOString(), now)).toBe(true);
    expect(exitOnIstDay(istWallTimeToUtc(2026, 10, 26, 22, 0, 0).toISOString(), now)).toBe(false);
  });

  it("drops a stored exit that has no usable price", () => {
    const kept = parseStoredExits([
      { id: "a", symbol: "NIFTY26DEC22000PE", quantity: -650, average: 120, exitPrice: 90, previousClose: 110, exitedAt: "2026-11-27T06:30:00.000Z" },
      { id: "b", symbol: "NIFTY26DEC22000CE", quantity: 75, average: 10, exitPrice: 0, previousClose: null, exitedAt: "2026-11-27T06:30:00.000Z" },
    ]);
    expect(kept.map((exit) => exit.id)).toEqual(["a"]);
  });
});
