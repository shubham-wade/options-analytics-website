import { describe, expect, it } from "vitest";
import { parseQualitativeRatings } from "@/lib/stocks/parse";
import { rateStock, revenueCagr } from "@/lib/stocks/rating";
import type { StockFile, StockSnapshot } from "@/lib/stocks/types";

function snapshot(overrides: Partial<StockSnapshot> = {}): StockSnapshot {
  return {
    date: "2026-11-25",
    savedAt: "2026-11-25T10:00:00.000Z",
    price: {
      last: 100,
      change: null,
      changePercent: null,
      open: null,
      high: null,
      low: null,
      previousClose: null,
      volume: null,
      average: null,
      averageSource: null,
      yearHigh: null,
      yearLow: null,
      source: "groww",
    },
    fundamentals: {
      marketCapCrore: 47869,
      pe: 35,
      industryPe: 38,
      eps: null,
      pb: null,
      roe: 84.19,
      debtToEquity: 0.03,
      bookValue: null,
      dividendYield: 3.3,
      faceValue: null,
    },
    holding: null,
    holdings: [
      { quarter: "Sep 2025", promoter: 51, mutualFunds: 10, insurance: 5, foreignInstitutions: 8, retailAndOthers: 26 },
      { quarter: "Sep 2026", promoter: 51, mutualFunds: 11, insurance: 5, foreignInstitutions: 9, retailAndOthers: 24 },
    ],
    years: [
      { year: "2022", revenue: 80, profit: 16, netWorth: 20 },
      { year: "2026", revenue: 100, profit: 20, netWorth: 24 },
    ],
    quarters: [],
    growth: { revenueOneYear: 13, revenueThreeYear: 5, profitOneYear: 4, profitThreeYear: 8 },
    ...overrides,
  };
}

function file(overrides: Partial<StockFile> = {}, snap: Partial<StockSnapshot> = {}): StockFile {
  return {
    symbol: "COLPAL",
    name: "Colgate",
    isin: null,
    industry: null,
    exchange: "NSE",
    searchId: "colgate-palmolive",
    snapshots: [snapshot(snap)],
    pe: { median: 40, high: 55, samples: 20, asOf: "2026-11-25" },
    ...overrides,
  };
}

function point(stock: StockFile, id: string) {
  return rateStock(stock).points.find((row) => row.id === id);
}

describe("stock rating", () => {
  it("scores the figures on the file and leaves missing statements blank", () => {
    const rating = rateStock(file());
    expect(point(file(), "size")?.score).toBeNull();
    expect(point(file(), "size")?.rated).toBe(false);
    expect(point(file(), "size")?.reading).toContain("large");
    expect(point(file(), "sales")?.score).toBe(6);
    expect(point(file(), "profit")?.score).toBe(7);
    expect(point(file(), "roe")?.score).toBe(8);
    expect(point(file(), "debt")?.score).toBe(10);
    expect(point(file(), "shareholding")?.score).toBe(10);
    expect(point(file(), "shareholding")?.reading).toContain("Public");
    expect(point(file(), "shareholding")?.reading).toContain("smaller public holding");
    expect(point(file(), "dividend")?.score).toBe(9);
    expect(point(file(), "pe")?.score).toBe(8);
    expect(point(file(), "peg")?.score).toBe(2);
    expect(point(file(), "margin-trend")?.score).toBeNull();
    expect(point(file(), "pb")?.score).toBeNull();
    expect(point(file(), "pledge")?.score).toBeNull();
    expect(point(file(), "interest-cover")?.score).toBeNull();
    expect(point(file(), "operating-margin")?.score).toBeNull();
    expect(point(file(), "fixed-assets")?.score).toBeNull();
    expect(point(file(), "operating-cash")?.score).toBeNull();
    expect(point(file(), "business")?.score).toBeNull();
    expect(rating.scored).toBe(8);
    expect(rating.total).toBe(20);
    expect(rating.score).toBe(7.5);
    expect(point(file(), "roe")?.standard).toContain("Above 40%");
    expect(point(file(), "sales")?.reading).toContain("Not on the file: 5-year, 10-year");
  });

  it("uses a five-year sales series when the years reach back that far", () => {
    const years = [
      { year: "2016", revenue: 100, profit: 10, netWorth: 40 },
      { year: "2021", revenue: 200, profit: 20, netWorth: 50 },
      { year: "2026", revenue: 260, profit: 30, netWorth: 70 },
    ];
    expect(revenueCagr(years, 5)).toBeCloseTo((260 / 200) ** (1 / 5) * 100 - 100, 5);
    expect(revenueCagr(years, 10)).toBeCloseTo((260 / 100) ** (1 / 10) * 100 - 100, 5);
    const sales = point(file({}, { years, growth: null }), "sales");
    expect(sales?.score).not.toBeNull();
    expect(sales?.reading).toContain("5-year");
    expect(sales?.reading).toContain("10-year");
    expect(sales?.reading).toContain("Not on the file: TTM, 3-year");
  });

  it("does not treat a missing figure as zero", () => {
    const bare = file(
      { pe: null },
      {
        fundamentals: {
          marketCapCrore: null,
          pe: null,
          industryPe: null,
          eps: null,
          pb: null,
          roe: null,
          debtToEquity: null,
          bookValue: null,
          dividendYield: null,
          faceValue: null,
        },
        holdings: [],
        years: [],
        growth: null,
      },
    );
    const rating = rateStock(bare);
    expect(rating.score).toBeNull();
    expect(rating.scored).toBe(0);
  });

  it("folds an owner score into the average and keeps the note", () => {
    const rated = file({ ratings: { business: { score: 6, note: "Repeat oral-care buying." } } });
    expect(point(rated, "business")?.score).toBe(6);
    expect(point(rated, "business")?.reading).toBe("Repeat oral-care buying.");
    expect(rateStock(rated).scored).toBe(9);
    expect(rateStock(rated).score).toBe(7.3);
  });

  it("marks a micro market cap and averages consistency into sales, profit, and ROE", () => {
    const years = [
      { year: "2023", revenue: 100, profit: 20, netWorth: 100 },
      { year: "2024", revenue: 112, profit: 22, netWorth: 110 },
      { year: "2025", revenue: 124, profit: 18, netWorth: 108 },
      { year: "2026", revenue: 140, profit: 28, netWorth: 120 },
    ];
    const steady = file(
      {},
      {
        years,
        growth: null,
        fundamentals: {
          marketCapCrore: 800,
          pe: null,
          industryPe: null,
          eps: null,
          pb: null,
          roe: 22,
          debtToEquity: null,
          bookValue: null,
          dividendYield: null,
          faceValue: null,
        },
      },
    );
    expect(point(steady, "size")?.caution).toBe("Small and risky");
    expect(point(steady, "size")?.reading).toContain("micro");
    expect(point(steady, "sales")?.reading).toContain("Consistency 10 of 10");
    expect(point(steady, "sales")?.score).toBe(10);
    expect(point(steady, "profit")?.reading).toContain("2025");
    expect(point(steady, "profit")?.score).toBeLessThan(9);
    expect(point(steady, "roe")?.reading).toContain("Consistency");
    expect(point(steady, "roe")?.score).toBe(9);
  });

  it("scores margin, book value, the latest quarter, and price to book", () => {
    const extra = file(
      {},
      {
        years: [
          { year: "2023", revenue: 100, profit: 10, netWorth: 100 },
          { year: "2024", revenue: 110, profit: 14, netWorth: 110 },
          { year: "2025", revenue: 120, profit: 18, netWorth: 121 },
        ],
        quarters: [
          { quarter: "Sep '25", revenue: 100, profit: 10 },
          { quarter: "Sep '26", revenue: 120, profit: 13 },
        ],
        fundamentals: {
          marketCapCrore: 47869,
          pe: 12,
          industryPe: 18,
          eps: null,
          pb: 3,
          roe: 30,
          debtToEquity: 0.03,
          bookValue: null,
          dividendYield: 3.3,
          faceValue: null,
        },
        growth: { revenueOneYear: 10, revenueThreeYear: 10, profitOneYear: 20, profitThreeYear: 12 },
      },
    );
    expect(point(extra, "margin-trend")?.score).toBe(9);
    expect(point(extra, "net-worth")?.score).toBe(10);
    expect(point(extra, "quarters")?.score).toBe(10);
    expect(point(extra, "pb")?.reading).toContain("15% hurdle");
    expect(point(extra, "pb")?.score).toBe(6);
    expect(point(extra, "peg")?.score).toBe(9);
  });

  it("rejects a score outside 0 to 10", () => {
    expect(parseQualitativeRatings({ management: { score: 0, note: "" } }).management?.score).toBe(0);
    expect(() => parseQualitativeRatings({ concall: { score: 11, note: "" } })).toThrow(/0 to 10/);
  });
});
