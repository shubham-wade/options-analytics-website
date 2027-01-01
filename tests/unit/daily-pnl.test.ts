import { describe, expect, it } from "vitest";
import { CAPITAL_BASE_LAKH, NSE_HOLIDAYS, SEEDED_ACCOUNT_PNL, SEEDED_DAILY_PNL, buildDailySeries, movedSince, progressSummary, signedProgressSeries } from "@/lib/pnl/daily";

describe("daily P&L season", () => {
  const series = buildDailySeries(SEEDED_DAILY_PNL);

  it("starts on 1 Oct, ends on 31 Mar, and keeps only weekdays", () => {
    expect(series[0]?.date).toBe("2026-10-01");
    expect(series.at(-1)?.date).toBe("2027-03-31");
    expect(series.some((point) => point.date === "2026-10-03" || point.date === "2026-10-04")).toBe(false);
  });

  it("drops published NSE holidays, including Gandhi Jayanti", () => {
    expect(series.some((point) => point.date === "2026-10-02")).toBe(false);
    expect(NSE_HOLIDAYS["2026-10-02"]).toMatch(/Gandhi/);
    expect(series.some((point) => point.date === "2026-10-20" || point.date === "2026-12-25")).toBe(false);
    expect(series.some((point) => point.date === "2027-01-26")).toBe(false);
  });

  it("plots the file entries and leaves later weekdays open through 31 Mar", () => {
    expect(series.at(-1)?.date).toBe("2027-03-31");
    expect(series.find((point) => point.date === "2026-10-01")?.pnl).toBe(-20.85);
    expect(series.find((point) => point.date === "2026-10-08")?.pnl).toBe(-20.95);
    expect(series.find((point) => point.date === "2026-10-14")?.pnl).toBe(-19.95);
    expect(series.find((point) => point.date === "2026-10-15")?.pnl).toBe(-19.85);
    expect(series.find((point) => point.date === "2026-10-16")?.pnl).toBe(-19.5);
    expect(series.find((point) => point.date === "2026-10-19")?.pnl).toBe(-20);
    expect(series.find((point) => point.date === "2026-10-21")?.pnl).toBe(-20.65);
    expect(series.find((point) => point.date === "2026-10-22")?.pnl).toBe(-20.85);
    expect(series.find((point) => point.date === "2026-10-23")?.pnl).toBe(-21.65);
    expect(series.find((point) => point.date === "2026-10-26")?.pnl).toBe(-20.7);
    expect(series.find((point) => point.date === "2026-10-27")?.pnl).toBe(-20.75);
    expect(series.find((point) => point.date === "2026-10-28")?.pnl).toBe(-20.5);
    expect(series.find((point) => point.date === "2026-10-29")?.pnl).toBe(-19.65);
    expect(series.find((point) => point.date === "2026-10-30")?.pnl).toBe(-19.65);
    expect(series.find((point) => point.date === "2026-11-02")?.pnl).toBe(-19.91);
    expect(series.find((point) => point.date === "2026-11-03")?.pnl).toBe(-20.08);
    expect(series.find((point) => point.date === "2026-11-04")?.pnl).toBe(-20.33);
    expect(series.find((point) => point.date === "2026-11-05")?.pnl).toBe(-22.27);
    expect(series.find((point) => point.date === "2026-11-06")?.pnl).toBe(-24.1);
    expect(series.find((point) => point.date === "2026-11-08")?.pnl).toBe(-23.38);
    expect(series.some((point) => point.date === "2026-11-07")).toBe(false);
    expect(series.find((point) => point.date === "2026-11-09")?.pnl).toBe(-23.01);
    expect(series.some((point) => point.date === "2026-11-10")).toBe(false);
    expect(series.find((point) => point.date === "2026-11-11")?.pnl).toBe(-23.47);
    expect(series.find((point) => point.date === "2026-11-12")?.pnl).toBe(-23);
    expect(series.find((point) => point.date === "2026-11-13")?.pnl).toBe(-22.79);
    expect(series.some((point) => point.date === "2026-11-14" || point.date === "2026-11-15")).toBe(false);
    expect(series.find((point) => point.date === "2026-11-16")?.pnl).toBe(-22.5);
    expect(series.find((point) => point.date === "2026-11-17")?.pnl).toBe(-22.23);
    expect(series.find((point) => point.date === "2026-11-18")?.pnl).toBe(-22.53);
    expect(series.find((point) => point.date === "2026-11-19")?.pnl).toBe(-22.07);
    expect(series.find((point) => point.date === "2026-11-20")?.pnl).toBe(-22.88);
    expect(series.some((point) => point.date === "2026-11-21" || point.date === "2026-11-22")).toBe(false);
    expect(series.find((point) => point.date === "2026-11-23")?.pnl).toBe(-24.84);
    expect(series.some((point) => point.date === "2026-11-24")).toBe(false);
    expect(series.find((point) => point.date === "2026-11-25")?.pnl).toBe(-22.36);
    expect(series.find((point) => point.date === "2026-11-26")?.pnl).toBe(-21.92);
    expect(series.find((point) => point.date === "2026-11-27")?.pnl).toBe(-22.34);
    expect(series.some((point) => point.date === "2026-11-28" || point.date === "2026-11-29")).toBe(false);
    expect(series.find((point) => point.date === "2026-11-30")?.pnl).toBe(-21.67);
    expect(series.find((point) => point.date === "2026-12-01")?.pnl).toBe(-21.23);
    expect(series.find((point) => point.date === "2026-12-02")?.pnl).toBe(-21.72);
    expect(series.find((point) => point.date === "2026-12-03")?.pnl).toBe(-21.18);
    expect(series.find((point) => point.date === "2026-12-04")?.pnl).toBe(-20.96);
    expect(series.some((point) => point.date === "2026-12-05" || point.date === "2026-12-06")).toBe(false);
    expect(series.find((point) => point.date === "2026-12-07")?.pnl).toBe(-20.61);
    expect(series.find((point) => point.date === "2026-12-08")?.pnl).toBe(-20.88);
    expect(series.find((point) => point.date === "2026-12-09")?.pnl).toBe(-20.97);
    expect(series.find((point) => point.date === "2026-12-10")?.pnl).toBe(-21.77);
    expect(series.find((point) => point.date === "2026-12-11")?.pnl).toBe(-22.64);
    expect(series.some((point) => point.date === "2026-12-12" || point.date === "2026-12-13")).toBe(false);
    expect(series.find((point) => point.date === "2026-12-14")?.pnl).toBe(-22.79);
    expect(series.find((point) => point.date === "2026-12-15")?.pnl).toBe(-22.54);
    expect(series.find((point) => point.date === "2026-12-16")?.pnl).toBe(-23.39);
    expect(series.find((point) => point.date === "2026-12-17")?.pnl).toBe(-23.19);
    expect(series.find((point) => point.date === "2026-12-18")?.pnl).toBe(-22.36);
    expect(series.some((point) => point.date === "2026-12-19" || point.date === "2026-12-20")).toBe(false);
    expect(series.find((point) => point.date === "2026-12-21")?.pnl).toBe(-22.84);
    expect(series.find((point) => point.date === "2026-12-22")?.pnl).toBe(-23.18);
    expect(series.find((point) => point.date === "2026-12-23")?.pnl).toBe(-22.96);
    expect(series.find((point) => point.date === "2026-12-24")?.pnl).toBe(-23.69);
    expect(series.some((point) => point.date === "2026-12-25")).toBe(false);
    expect(series.some((point) => point.date === "2026-12-26" || point.date === "2026-12-27")).toBe(false);
    expect(series.find((point) => point.date === "2026-12-28")?.pnl).toBe(-23.29);
    expect(series.find((point) => point.date === "2026-12-29")?.pnl).toBe(-23.43);
    expect(series.find((point) => point.date === "2026-12-30")?.pnl).toBe(-24.48);
    expect(series.find((point) => point.date === "2026-12-31")?.pnl).toBe(-24.26);
    expect(series.find((point) => point.date === "2027-01-01")?.pnl).toBe(-23.84);
    const progress = progressSummary(series);
    expect(progress.latest).toBe(-23.84);
    expect(progress.asOf).toBe("2027-01-01");
    expect(progress.change).toBeCloseTo(-2.99);
    expect(progress.count).toBe(63);
  });

  it("keeps each account pair equal to that day's combined total", () => {
    for (const [date, split] of Object.entries(SEEDED_ACCOUNT_PNL)) {
      expect(SEEDED_DAILY_PNL[date]).toBeCloseTo(split.NW0560 + split.SG3752, 2);
    }
    expect(SEEDED_ACCOUNT_PNL["2026-12-10"]).toEqual({ NW0560: -10.26, SG3752: -11.51 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-11"]).toEqual({ NW0560: -11.20, SG3752: -11.44 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-14"]).toEqual({ NW0560: -11.31, SG3752: -11.48 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-15"]).toEqual({ NW0560: -11.56, SG3752: -10.98 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-16"]).toEqual({ NW0560: -11.66, SG3752: -11.73 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-17"]).toEqual({ NW0560: -11.41, SG3752: -11.78 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-18"]).toEqual({ NW0560: -11.15, SG3752: -11.21 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-21"]).toEqual({ NW0560: -11.36, SG3752: -11.48 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-22"]).toEqual({ NW0560: -11.40, SG3752: -11.78 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-23"]).toEqual({ NW0560: -11.36, SG3752: -11.60 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-24"]).toEqual({ NW0560: -11.46, SG3752: -12.23 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-28"]).toEqual({ NW0560: -11.30, SG3752: -11.99 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-29"]).toEqual({ NW0560: -11.34, SG3752: -12.09 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-30"]).toEqual({ NW0560: -11.46, SG3752: -13.02 });
    expect(SEEDED_ACCOUNT_PNL["2026-12-31"]).toEqual({ NW0560: -11.41, SG3752: -12.85 });
    expect(SEEDED_ACCOUNT_PNL["2027-01-01"]).toEqual({ NW0560: -11.38, SG3752: -12.46 });
    expect(SEEDED_ACCOUNT_PNL["2026-11-23"]).toEqual({ NW0560: -10.99, SG3752: -13.85 });
    expect(SEEDED_ACCOUNT_PNL["2026-10-01"]).toEqual({ NW0560: -7.15, SG3752: -13.70 });
    expect(SEEDED_ACCOUNT_PNL["2026-11-08"]).toEqual({ NW0560: -9.77, SG3752: -13.61 });
    expect(SEEDED_ACCOUNT_PNL["2026-11-07"]).toBeUndefined();
    const opening = SEEDED_ACCOUNT_PNL["2026-10-01"];
    const closing = SEEDED_ACCOUNT_PNL["2027-01-01"];
    expect(opening && closing ? movedSince(closing.NW0560, opening.NW0560) : null).toBeCloseTo(-4.23);
    expect(opening && closing ? movedSince(closing.SG3752, opening.SG3752) : null).toBeCloseTo(1.24);
  });

  it("keeps losses on the red series and gains on the green series", () => {
    const signed = signedProgressSeries(series);
    const october8 = signed.find((point) => point.date === "2026-10-08" && !point.crossing);
    expect(october8?.loss).toBe(-20.95);
    expect(october8?.gain).toBeNull();
    const crossed = signedProgressSeries([
      { date: "2026-10-19", pnl: -2 },
      { date: "2026-10-21", pnl: 4 },
    ]);
    expect(crossed.filter((point) => point.crossing)).toEqual([
      { x: 1 / 3, date: "2026-10-19", pnl: 0, loss: 0, gain: 0, capital: null, adjustment: null, adjustmentNote: null, salary: null, crossing: true },
    ]);
    const gapped = signedProgressSeries([
      { date: "2026-10-19", pnl: -2 },
      { date: "2026-10-20", pnl: null },
      { date: "2026-10-21", pnl: 4 },
    ]);
    expect(gapped.some((point) => point.crossing)).toBe(false);
  });

  it("moves capital by the P&L change since 2 Nov, including earlier days", () => {
    const signed = signedProgressSeries(series);
    const october1 = signed.find((point) => point.date === "2026-10-01" && !point.crossing);
    const november2 = signed.find((point) => point.date === "2026-11-02" && !point.crossing);
    const november3 = signed.find((point) => point.date === "2026-11-03" && !point.crossing);
    const november6 = signed.find((point) => point.date === "2026-11-06" && !point.crossing);
    const november8 = signed.find((point) => point.date === "2026-11-08" && !point.crossing);
    const november9 = signed.find((point) => point.date === "2026-11-09" && !point.crossing);
    const november11 = signed.find((point) => point.date === "2026-11-11" && !point.crossing);
    const november12 = signed.find((point) => point.date === "2026-11-12" && !point.crossing);
    const november13 = signed.find((point) => point.date === "2026-11-13" && !point.crossing);
    const november16 = signed.find((point) => point.date === "2026-11-16" && !point.crossing);
    const november17 = signed.find((point) => point.date === "2026-11-17" && !point.crossing);
    const november18 = signed.find((point) => point.date === "2026-11-18" && !point.crossing);
    const november19 = signed.find((point) => point.date === "2026-11-19" && !point.crossing);
    const november20 = signed.find((point) => point.date === "2026-11-20" && !point.crossing);
    const november23 = signed.find((point) => point.date === "2026-11-23" && !point.crossing);
    const november25 = signed.find((point) => point.date === "2026-11-25" && !point.crossing);
    const november26 = signed.find((point) => point.date === "2026-11-26" && !point.crossing);
    const november27 = signed.find((point) => point.date === "2026-11-27" && !point.crossing);
    const november30 = signed.find((point) => point.date === "2026-11-30" && !point.crossing);
    const december1 = signed.find((point) => point.date === "2026-12-01" && !point.crossing);
    const december2 = signed.find((point) => point.date === "2026-12-02" && !point.crossing);
    const december3 = signed.find((point) => point.date === "2026-12-03" && !point.crossing);
    const december4 = signed.find((point) => point.date === "2026-12-04" && !point.crossing);
    const december7 = signed.find((point) => point.date === "2026-12-07" && !point.crossing);
    const december8 = signed.find((point) => point.date === "2026-12-08" && !point.crossing);
    const december9 = signed.find((point) => point.date === "2026-12-09" && !point.crossing);
    const december10 = signed.find((point) => point.date === "2026-12-10" && !point.crossing);
    const december11 = signed.find((point) => point.date === "2026-12-11" && !point.crossing);
    const december14 = signed.find((point) => point.date === "2026-12-14" && !point.crossing);
    const december15 = signed.find((point) => point.date === "2026-12-15" && !point.crossing);
    const december16 = signed.find((point) => point.date === "2026-12-16" && !point.crossing);
    const december17 = signed.find((point) => point.date === "2026-12-17" && !point.crossing);
    const december18 = signed.find((point) => point.date === "2026-12-18" && !point.crossing);
    const december21 = signed.find((point) => point.date === "2026-12-21" && !point.crossing);
    const december22 = signed.find((point) => point.date === "2026-12-22" && !point.crossing);
    const december23 = signed.find((point) => point.date === "2026-12-23" && !point.crossing);
    const december24 = signed.find((point) => point.date === "2026-12-24" && !point.crossing);
    const december28 = signed.find((point) => point.date === "2026-12-28" && !point.crossing);
    const december29 = signed.find((point) => point.date === "2026-12-29" && !point.crossing);
    const december30 = signed.find((point) => point.date === "2026-12-30" && !point.crossing);
    const december31 = signed.find((point) => point.date === "2026-12-31" && !point.crossing);
    const january1 = signed.find((point) => point.date === "2027-01-01" && !point.crossing);
    expect(october1?.capital).toBeCloseTo(67.31, 2);
    expect(october1?.salary).toBeNull();
    expect(november2?.capital).toBeCloseTo(CAPITAL_BASE_LAKH - 3.7, 2);
    expect(november2?.salary).toBe(3.7);
    expect(november3?.capital).toBeCloseTo(71.78, 2);
    expect(november6?.capital).toBeCloseTo(67.76, 2);
    expect(november8?.capital).toBeCloseTo(68.48, 2);
    expect(november9?.capital).toBeCloseTo(68.35, 2);
    expect(november11?.capital).toBeCloseTo(67.89, 2);
    expect(november12?.capital).toBeCloseTo(68.36, 2);
    expect(november13?.capital).toBeCloseTo(68.57, 2);
    expect(november16?.capital).toBeCloseTo(68.86, 2);
    expect(november17?.capital).toBeCloseTo(69.13, 2);
    expect(november18?.capital).toBeCloseTo(68.83, 2);
    expect(november19?.capital).toBeCloseTo(69.29, 2);
    expect(november20?.capital).toBeCloseTo(68.48, 2);
    expect(november23?.capital).toBeCloseTo(66.52, 2);
    expect(november25?.capital).toBeCloseTo(69, 2);
    expect(november26?.capital).toBeCloseTo(69.44, 2);
    expect(november27?.capital).toBeCloseTo(69.02, 2);
    expect(november27?.salary).toBeNull();
    expect(november30?.capital).toBeCloseTo(69.69, 2);
    expect(november30?.salary).toBeNull();
    expect(december1?.capital).toBeCloseTo(73.83, 2);
    expect(december1?.salary).toBe(3.7);
    expect(december1?.adjustment).toBeNull();
    expect(december2?.capital).toBeCloseTo(73.34, 2);
    expect(december2?.adjustment).toBeNull();
    expect(december3?.capital).toBeCloseTo(73.88, 2);
    expect(december3?.adjustment).toBeNull();
    expect(december4?.capital).toBeCloseTo(74.1, 2);
    expect(december4?.adjustment).toBeNull();
    expect(december7?.capital).toBeCloseTo(74.45, 2);
    expect(december7?.adjustment).toBeNull();
    expect(december8?.capital).toBeCloseTo(72.75, 2);
    expect(december8?.adjustment).toBeCloseTo(-1.43, 2);
    expect(december8?.adjustmentNote).toBe("Gold fall and expenses");
    expect(december9?.capital).toBeCloseTo(72.66, 2);
    expect(december9?.adjustment).toBeNull();
    expect(december9?.adjustmentNote).toBeNull();
    expect(december10?.capital).toBeCloseTo(71.86, 2);
    expect(december10?.adjustment).toBeNull();
    expect(december10?.adjustmentNote).toBeNull();
    expect(december11?.capital).toBeCloseTo(70.99, 2);
    expect(december11?.adjustment).toBeNull();
    expect(december11?.salary).toBeNull();
    expect(december14?.capital).toBeCloseTo(70.84, 2);
    expect(december14?.adjustment).toBeNull();
    expect(december14?.salary).toBeNull();
    expect(december15?.capital).toBeCloseTo(71.09, 2);
    expect(december15?.adjustment).toBeNull();
    expect(december15?.salary).toBeNull();
    expect(december16?.capital).toBeCloseTo(70.24, 2);
    expect(december16?.adjustment).toBeNull();
    expect(december16?.salary).toBeNull();
    expect(december17?.capital).toBeCloseTo(70.44, 2);
    expect(december17?.adjustment).toBeNull();
    expect(december17?.salary).toBeNull();
    expect(december18?.capital).toBeCloseTo(71.27, 2);
    expect(december18?.adjustment).toBeNull();
    expect(december18?.salary).toBeNull();
    expect(december21?.capital).toBeCloseTo(70.79, 2);
    expect(december21?.adjustment).toBeNull();
    expect(december21?.salary).toBeNull();
    expect(december22?.capital).toBeCloseTo(70.45, 2);
    expect(december22?.adjustment).toBeNull();
    expect(december22?.salary).toBeNull();
    expect(december23?.capital).toBeCloseTo(70.67, 2);
    expect(december23?.adjustment).toBeNull();
    expect(december23?.salary).toBeNull();
    expect(december24?.capital).toBeCloseTo(69.94, 2);
    expect(december24?.adjustment).toBeNull();
    expect(december24?.salary).toBeNull();
    expect(december28?.capital).toBeCloseTo(70.34, 2);
    expect(december28?.adjustment).toBeNull();
    expect(december28?.salary).toBeNull();
    expect(december29?.capital).toBeCloseTo(70.20, 2);
    expect(december29?.adjustment).toBeNull();
    expect(december29?.salary).toBeNull();
    expect(december30?.capital).toBeCloseTo(69.15, 2);
    expect(december30?.adjustment).toBeNull();
    expect(december30?.salary).toBeNull();
    expect(december31?.capital).toBeCloseTo(69.37, 2);
    expect(december31?.adjustment).toBeNull();
    expect(december31?.salary).toBeNull();
    expect(january1?.capital).toBeCloseTo(69.79, 2);
    expect(january1?.adjustment).toBeNull();
    expect(january1?.salary).toBeNull();
    expect(movedSince(january1?.capital, october1?.capital)).toBeCloseTo(2.48);
    expect(november9?.adjustment).toBe(-0.5);
    expect(november25?.adjustment).toBeNull();
    expect(november26?.adjustment).toBeNull();
    expect(november27?.adjustment).toBeNull();
    expect(november30?.adjustment).toBeNull();
    expect(november8?.adjustment).toBeNull();
  });

  it("keeps a capital removal in the total and still applies the next P&L change", () => {
    const signed = signedProgressSeries(
      [
        { date: "2026-11-02", pnl: -19.91 },
        { date: "2026-11-06", pnl: -23.8 },
        { date: "2026-11-09", pnl: -24.3 },
        { date: "2026-11-10", pnl: -24.5 },
      ],
      { "2026-11-09": -1 },
      {},
      {},
      [],
    );
    expect(signed.find((point) => point.date === "2026-11-06")?.capital).toBeCloseTo(71.76, 2);
    expect(signed.find((point) => point.date === "2026-11-09")?.capital).toBeCloseTo(70.26, 2);
    expect(signed.find((point) => point.date === "2026-11-09")?.adjustment).toBe(-1);
    expect(signed.find((point) => point.date === "2026-11-10")?.capital).toBeCloseTo(70.06, 2);
    expect(signed.find((point) => point.date === "2026-11-10")?.adjustment).toBeNull();
  });
});
