import { describe, expect, it } from "vitest";
import { alertLabel, buildAlert, evaluateAlerts, parseAlertChange, type HoldingQuote } from "@/lib/holdings/alerts";
import { applyHoldingNote, emptyHoldingNotes } from "@/lib/holdings/notes";
import { holdingRow, sortHoldings } from "@/lib/holdings/view";
import { selectEquityHoldings } from "@/lib/kite/equity-holdings";

const quote = (overrides: Partial<HoldingQuote> = {}): HoldingQuote => ({
  last: 100,
  pe: 20,
  newsTitles: ["Old headline"],
  results: [],
  dividends: [],
  ...overrides,
});

describe("holding alerts", () => {
  it("highlights a drop of 10 percent from the anchor and ignores a smaller move", () => {
    const alert = buildAlert(
      { kind: "drop", percent: 10, pe: null },
      { last: 100, date: "2026-12-09", titles: [], nowIso: "2026-12-09T10:00:00.000Z" },
    );
    expect(alert.anchorPrice).toBe(100);
    expect(evaluateAlerts([alert], quote({ last: 90 }), "2026-12-10")).toEqual([
      { id: alert.id, text: "Down 10.0% from ₹100 on 2026-12-09" },
    ]);
    expect(evaluateAlerts([alert], quote({ last: 91 }), "2026-12-10")).toEqual([]);
  });

  it("highlights a rise, a P/E level, and a new headline or a near result", () => {
    const rise = buildAlert({ kind: "rise", percent: 10, pe: null }, { last: 100, date: "2026-12-09", titles: [], nowIso: "2026-12-09T10:00:00.000Z" });
    expect(evaluateAlerts([rise], quote({ last: 110 }), "2026-12-10")[0]?.text).toBe("Up 10.0% from ₹100 on 2026-12-09");
    const cheap = buildAlert({ kind: "pe-below", percent: null, pe: 15 }, { last: null, date: "2026-12-09", titles: [], nowIso: "2026-12-09T10:00:00.000Z" });
    expect(evaluateAlerts([cheap], quote({ pe: 14 }), "2026-12-09")[0]?.text).toBe("P/E 14 is at or below 15");
    expect(evaluateAlerts([cheap], quote({ pe: 16 }), "2026-12-09")).toEqual([]);
    const news = buildAlert(
      { kind: "news", percent: null, pe: null },
      { last: null, date: "2026-12-09", titles: ["Old headline"], nowIso: "2026-12-09T10:00:00.000Z" },
    );
    expect(evaluateAlerts([news], quote(), "2026-12-09")).toEqual([]);
    expect(evaluateAlerts([news], quote({ newsTitles: ["Old headline", "Fresh headline"] }), "2026-12-09")[0]?.text).toContain("Fresh headline");
    expect(evaluateAlerts([news], quote({ results: [{ date: "2026-12-20", title: "Quarterly Result" }] }), "2026-12-09")[0]?.text).toContain("2026-12-20");
    expect(evaluateAlerts([news], quote({ results: [{ date: "2026-10-01", title: "Quarterly Result" }] }), "2026-12-09")).toEqual([]);
    expect(alertLabel(rise)).toBe("Up 10% from ₹100");
  });

  it("rejects a blank move and keeps eight as the limit", () => {
    expect(() => parseAlertChange({ add: { kind: "drop", percent: 0 } })).toThrow(/percent/);
    expect(() =>
      buildAlert({ kind: "drop", percent: 10, pe: null }, { last: 100, date: "2026-12-09", titles: [], nowIso: "2026-12-09T10:00:00.000Z", existing: 8 }),
    ).toThrow(/Eight/);
    expect(parseAlertChange({ remove: "al-1" })).toEqual({ remove: "al-1" });
  });

  it("keeps NSE delivery holdings and drops a flat or duplicate BSE line", () => {
    const rows = selectEquityHoldings([
      { tradingsymbol: "suzlon", exchange: "NSE", quantity: 10, average_price: 50, last_price: 48, pnl: -20, day_change_percentage: -1.2 },
      { tradingsymbol: "SUZLON", exchange: "BSE", quantity: 10, last_price: 47 },
      { tradingsymbol: "INFY", exchange: "NSE", quantity: 0, last_price: 100 },
      { tradingsymbol: "NIFTY24DEC24000CE", exchange: "NFO", quantity: 50, last_price: 12 },
    ]);
    expect(rows).toEqual([
      {
        symbol: "SUZLON",
        exchange: "NSE",
        quantity: 10,
        averagePrice: 50,
        lastPrice: 48,
        closePrice: null,
        pnl: -20,
        dayChangePercent: -1.2,
      },
    ]);
  });

  it("sorts a firing holding ahead and keeps the note off the stock file", () => {
    const alert = buildAlert({ kind: "drop", percent: 10, pe: null }, { last: 100, date: "2026-12-09", titles: [], nowIso: "2026-12-09T10:00:00.000Z" });
    const notes = applyHoldingNote(emptyHoldingNotes(), "AAA", { comment: "Check the margin", alerts: { add: { kind: "drop", percent: 10, pe: null } } }, {
      last: 100,
      date: "2026-12-09",
      titles: [],
      nowIso: "2026-12-09T10:00:00.000Z",
    });
    const held = { symbol: "AAA", exchange: "NSE" as const, quantity: 4, averagePrice: 80, lastPrice: 90, closePrice: 100, pnl: 40, dayChangePercent: -2 };
    const loud = holdingRow(held, notes.symbols.AAA ?? null, { pe: 12, newsTitles: [], results: [], dividends: [] }, "2026-12-10");
    const quiet = holdingRow({ ...held, symbol: "ZZZ", lastPrice: 90 }, null, null, "2026-12-10");
    expect(loud.fires).toHaveLength(1);
    expect(loud.comment).toBe("Check the margin");
    expect(loud.pe).toBe(12);
    expect(loud.alerts[0]?.anchorPrice).toBe(100);
    expect(alert.kind).toBe("drop");
    expect(sortHoldings([quiet, loud]).map((row) => row.symbol)).toEqual(["AAA", "ZZZ"]);
  });
});
