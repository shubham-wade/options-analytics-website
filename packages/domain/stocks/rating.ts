import type { QualitativeId, QualitativeMark, StockFile, StockYear } from "@/lib/stocks/types";

/**
 * Checklist scores for a saved stock file. Each point is 0 to 10.
 * A missing figure stays unscored. It is not treated as zero.
 * The combined score averages only the points that have a score.
 * This is a reading against the bands below. It is not a buy or sell call.
 */

export interface RatingPoint {
  id: string;
  group: "quantitative" | "qualitative";
  label: string;
  /** False for a row that is shown and kept out of the average, such as market cap. */
  rated: boolean;
  score: number | null;
  reading: string;
  standard: string;
  /** Short mark for a row that needs attention, such as a very small market cap. */
  caution: string | null;
}

export interface StockRating {
  score: number | null;
  scored: number;
  total: number;
  points: RatingPoint[];
}

export const QUALITATIVE_POINTS: { id: QualitativeId; label: string; standard: string }[] = [
  {
    id: "business",
    label: "Business",
    standard:
      "10 is a business you can explain in one sentence, with repeat buying and a position that is hard to copy. 5 is a real business whose edge is not clear. The saved company description is shown here and is not turned into a number.",
  },
  {
    id: "management",
    label: "Management team",
    standard:
      "10 is a team that has allocated capital carefully and said the same thing in good years and bad years. 5 is a team you have not yet checked. Nothing on the saved file names the managers, so this stays blank until you score it.",
  },
  {
    id: "concall",
    label: "Recent concall",
    standard:
      "10 is a recent call where management answered the hard questions and the guidance matched later numbers. 5 is a call you have not read. Concall transcripts are not on the saved file.",
  },
];

const GROWTH_STANDARD =
  "20% or more is 10. 15% is 8. 10% is 7. 5% is 5. Flat is 3. A fall is 2. The growth score averages every horizon that is on the file. A horizon the file does not have is left out, not scored as zero.";

const CONSISTENCY_STANDARD =
  "Consistency uses consecutive yearly steps. A step up more than 2% is up, inside 2% is flat, and down more than 2% is down. At least two steps are required. Every step up is 10. No down step is 9. One down step is 6. Two down steps, when that is still under half the steps, is 4. Down steps in half or more of the series is 2. The point averages this with the level. A shorter series leaves consistency out.";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Five stars. Each star is two points of the combined score. */
export function ratingStars(score: number | null): string {
  if (score == null) return "☆☆☆☆☆";
  const filled = Math.max(0, Math.min(5, Math.round(score / 2)));
  return "★★★★★".slice(0, filled) + "☆☆☆☆☆".slice(filled);
}

function round0(value: number): number {
  return Math.round(value);
}

function amount(value: number): string {
  if (Math.abs(value) < 1) return value.toFixed(2);
  return String(round1(value));
}

function growthScore(percent: number): number {
  if (percent >= 20) return 10;
  if (percent >= 15) return 8;
  if (percent >= 10) return 7;
  if (percent >= 5) return 5;
  if (percent >= 0) return 3;
  return 2;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function percentText(value: number): string {
  const rounded = round1(value);
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
}

/** Compound growth from the yearly revenue series when the span is long enough. */
export function revenueCagr(years: StockYear[], span: number): number | null {
  const rows = years.filter((row) => row.revenue != null && row.revenue > 0 && Number.isFinite(Number(row.year)));
  if (rows.length < 2) return null;
  const last = rows[rows.length - 1];
  const lastYear = Number(last.year);
  const start = [...rows].reverse().find((row) => lastYear - Number(row.year) >= span);
  if (!start || last.revenue == null || start.revenue == null || start.revenue <= 0) return null;
  const periods = lastYear - Number(start.year);
  if (periods < span) return null;
  return ((last.revenue / start.revenue) ** (1 / periods) - 1) * 100;
}

type YearStep = { to: string; kind: "up" | "flat" | "down" | "loss"; percent: number | null };

function seriesRows(years: StockYear[], pick: (row: StockYear) => number | null): { year: string; value: number }[] {
  return years
    .filter((row) => Number.isFinite(Number(row.year)) && pick(row) != null)
    .map((row) => ({ year: row.year, value: pick(row)! }));
}

function yearlySteps(rows: { year: string; value: number }[], lossAtOrBelowZero: boolean): YearStep[] {
  const steps: YearStep[] = [];
  for (let index = 1; index < rows.length; index += 1) {
    const previous = rows[index - 1];
    const current = rows[index];
    if (Number(current.year) - Number(previous.year) !== 1) continue;
    if (lossAtOrBelowZero && current.value <= 0) {
      steps.push({ to: current.year, kind: "loss", percent: null });
      continue;
    }
    if (previous.value === 0) continue;
    const percent = ((current.value - previous.value) / Math.abs(previous.value)) * 100;
    const kind = percent > 2 ? "up" : percent < -2 ? "down" : "flat";
    steps.push({ to: current.year, kind, percent });
  }
  return steps;
}

function consistencyScore(steps: YearStep[]): number | null {
  if (steps.length < 2) return null;
  const losses = steps.filter((step) => step.kind === "loss").length;
  if (losses > 0) return steps[steps.length - 1]?.kind === "loss" || losses >= 2 ? 2 : 3;
  const downs = steps.filter((step) => step.kind === "down").length;
  const ups = steps.filter((step) => step.kind === "up").length;
  if (downs === 0 && ups === steps.length) return 10;
  if (downs === 0) return 9;
  if (downs === 1) return 6;
  if (downs >= steps.length / 2) return 2;
  return 4;
}

function stepText(steps: YearStep[]): string {
  return steps
    .map((step) => (step.kind === "loss" || step.percent == null ? `${step.to} loss` : `${step.to} ${percentText(step.percent)}`))
    .join(", ");
}

function salesPoint(file: StockFile): RatingPoint {
  const latest = file.snapshots.at(-1);
  const growth = latest?.growth;
  const years = latest?.years ?? [];
  const horizons: { label: string; value: number }[] = [];
  if (growth?.revenueOneYear != null) horizons.push({ label: "TTM", value: growth.revenueOneYear });
  if (growth?.revenueThreeYear != null) horizons.push({ label: "3-year", value: growth.revenueThreeYear });
  const five = revenueCagr(years, 5);
  const ten = revenueCagr(years, 10);
  if (five != null) horizons.push({ label: "5-year", value: five });
  if (ten != null) horizons.push({ label: "10-year", value: ten });
  const score = average(horizons.map((row) => growthScore(row.value)));
  const steps = yearlySteps(seriesRows(years, (row) => row.revenue), false);
  const steady = consistencyScore(steps);
  const missing = [
    growth?.revenueOneYear == null ? "TTM" : null,
    growth?.revenueThreeYear == null ? "3-year" : null,
    five == null ? "5-year" : null,
    ten == null ? "10-year" : null,
  ].filter((label): label is string => label != null);
  const parts = [score, steady].filter((value): value is number => value != null);
  const reading = [
    horizons.length === 0 ? "Sales growth is not on this file." : `${horizons.map((row) => `${row.label} ${percentText(row.value)}`).join(", ")}.`,
    missing.length ? `Not on the file: ${missing.join(", ")}.` : null,
    steps.length === 0
      ? "Consecutive yearly sales are not on the file, so consistency is left out."
      : `Yearly sales: ${stepText(steps)}.${steady == null ? " That is too short to score consistency." : ` Consistency ${steady} of 10.`}`,
  ]
    .filter((line): line is string => line != null)
    .join(" ");
  return {
    id: "sales",
    group: "quantitative",
    label: "Sales growth",
    rated: true,
    score: parts.length ? round0(average(parts)!) : null,
    reading,
    standard: `${GROWTH_STANDARD} ${CONSISTENCY_STANDARD}`,
    caution: null,
  };
}

function profitPoint(file: StockFile): RatingPoint {
  const latest = file.snapshots.at(-1);
  const year = [...(latest?.years ?? [])].reverse().find((row) => row.revenue != null && row.revenue > 0 && row.profit != null);
  const margin = year && year.revenue ? (year.profit! / year.revenue) * 100 : null;
  const growth = [latest?.growth?.profitOneYear, latest?.growth?.profitThreeYear].filter((value): value is number => value != null);
  const marginScore =
    margin == null ? null : margin >= 20 ? 9 : margin >= 12 ? 7 : margin >= 8 ? 5 : margin >= 0 ? 3 : 1;
  const growthAverage = average(growth.map(growthScore));
  const steps = yearlySteps(seriesRows(latest?.years ?? [], (row) => row.profit), true);
  const steady = consistencyScore(steps);
  const parts = [marginScore, growthAverage, steady].filter((value): value is number => value != null);
  const reading = [
    year && margin != null ? `${year.year} net margin ${round1(margin)}% on profit ${round1(year.profit!)} and revenue ${round1(year.revenue!)}.` : null,
    latest?.growth?.profitOneYear != null ? `Profit TTM ${percentText(latest.growth.profitOneYear)}.` : null,
    latest?.growth?.profitThreeYear != null ? `Profit 3-year ${percentText(latest.growth.profitThreeYear)}.` : null,
    steps.length === 0
      ? "Consecutive yearly profit is not on the file, so consistency is left out."
      : `Yearly profit: ${stepText(steps)}.${steady == null ? " That is too short to score consistency." : ` Consistency ${steady} of 10.`}`,
  ]
    .filter((line): line is string => line != null)
    .join(" ");
  return {
    id: "profit",
    group: "quantitative",
    label: "Net profit",
    rated: true,
    score: parts.length ? round0(average(parts)!) : null,
    reading: reading || "Net profit and revenue are not both on this file.",
    standard: `Net margin of 20% or more is 9, 12% is 7, 8% is 5, a profit is 3, and a loss is 1. Profit growth uses the same bands as sales growth. ${CONSISTENCY_STANDARD} A loss year caps consistency at 3, and at 2 when the latest year is a loss or two years are losses. The point averages the margin, the growth, and the consistency when each is present.`,
    caution: null,
  };
}

function blankPoint(id: string, label: string, standard: string, reading?: string): RatingPoint {
  return {
    id,
    group: "quantitative",
    label,
    rated: true,
    score: null,
    reading: reading ?? "This line is not on the saved file. Groww’s saved statements carry revenue, net profit, and net worth.",
    standard,
    caution: null,
  };
}

function roeLevel(roe: number): number {
  if (roe >= 40) return 8;
  if (roe >= 20) return 9;
  if (roe >= 15) return 7;
  if (roe >= 10) return 5;
  if (roe >= 5) return 3;
  return 2;
}

function roeConsistency(values: number[]): number | null {
  if (values.length < 3) return null;
  const spread = Math.max(...values) - Math.min(...values);
  const below5 = values.filter((value) => value < 5).length;
  const below15 = values.filter((value) => value < 15).length;
  if (below5 > 0) return below5 >= 2 ? 2 : 3;
  if (values.every((value) => value >= 15) && spread <= 8) return 9;
  if (values.every((value) => value >= 15) && spread <= 15) return 7;
  if (below15 <= 1) return 5;
  return 3;
}

function roePoint(file: StockFile): RatingPoint {
  const reported = file.snapshots.at(-1)?.fundamentals.roe ?? null;
  const yearly = seriesRows(file.snapshots.at(-1)?.years ?? [], (row) =>
    row.profit != null && row.netWorth != null && row.netWorth > 0 ? (row.profit / row.netWorth) * 100 : null,
  );
  const steady = roeConsistency(yearly.map((row) => row.value));
  const level = reported == null ? (yearly.length ? roeLevel(yearly[yearly.length - 1].value) : null) : roeLevel(reported);
  const parts = [level, steady].filter((value): value is number => value != null);
  const reading = [
    reported == null ? (yearly.length ? null : "ROE is not on this file.") : `ROE is ${round1(reported)}%.`,
    yearly.length
      ? `Yearly profit over year-end net worth: ${yearly.map((row) => `${row.year} ${round1(row.value)}%`).join(", ")}.`
      : "Yearly profit and net worth are not both on the file, so consistency is left out.",
    steady == null && yearly.length ? "That series is too short to score consistency." : steady == null ? null : `Consistency ${steady} of 10.`,
  ]
    .filter((line): line is string => line != null)
    .join(" ");
  return {
    id: "roe",
    group: "quantitative",
    label: "ROE",
    rated: true,
    score: parts.length ? round0(average(parts)!) : null,
    reading,
    standard:
      "20% or more is 9. 15% is 7. 10% is 5. 5% is 3. Below 5% is 2. Above 40% is 8, because a very high ROE often means a thin equity base rather than a better business. Consistency uses yearly profit divided by that year’s net worth, when at least three years are on the file. All of those years at 15% or more with a spread of 8 points or less is 9. The same with a spread of 15 points is 7. A wider spread, or one year under 15%, is 5. A year under 5% is 3, and two such years is 2. The point averages the level and the consistency.",
    caution: null,
  };
}

function debtPoint(file: StockFile): RatingPoint {
  const debt = file.snapshots.at(-1)?.fundamentals.debtToEquity ?? null;
  const score = debt == null ? null : debt <= 0.1 ? 10 : debt <= 0.5 ? 8 : debt <= 1 ? 6 : debt <= 2 ? 4 : 2;
  return {
    id: "debt",
    group: "quantitative",
    label: "Borrowing",
    rated: true,
    score,
    reading: debt == null ? "Debt to equity is not on this file." : `Debt to equity is ${amount(debt)}.`,
    standard: "0.10 or below is 10. 0.50 is 8. 1 is 6. 2 is 4. Above 2 is 2. A lower ratio scores higher.",
    caution: null,
  };
}

function groupSum(parts: (number | null)[]): number | null {
  if (parts.every((part) => part == null)) return null;
  return parts.reduce<number>((sum, part) => sum + (part ?? 0), 0);
}

function moveLine(label: string, from: number | null, to: number | null, since: string): { text: string; delta: number | null } {
  if (to == null) return { text: `${label} is not on this file.`, delta: null };
  if (from == null) return { text: `${label} is ${round1(to)}% in the latest quarter.`, delta: null };
  const delta = to - from;
  if (Math.abs(delta) < 0.05) return { text: `${label} is ${round1(to)}%, unchanged since ${since}.`, delta: 0 };
  const size = round1(Math.abs(delta));
  const unit = size === 1 ? "point" : "points";
  const direction = delta > 0 ? "up" : "down";
  return { text: `${label} is ${round1(to)}%, ${direction} ${size} ${unit} since ${since}.`, delta };
}

const SHARE_STANDARD =
  "Starts at 5. Promoter 50% or more adds 2, and 35% adds 1. Promoter below 20% subtracts 2. A promoter fall of 2 points or more subtracts 2, and 5 points subtracts 3. FII or DII rising by 1 point adds 1. Either falling by 2 points subtracts 1. DII is mutual funds plus insurance. Public holding down by 1 point or more adds 1. Public up by 2 points or more subtracts 1.";

function sharePoint(file: StockFile): RatingPoint {
  const holdings = file.snapshots.at(-1)?.holdings ?? [];
  const first = holdings[0];
  const last = holdings.at(-1) ?? null;
  const empty: RatingPoint = {
    id: "shareholding",
    group: "quantitative",
    label: "Shareholding",
    rated: true,
    score: null,
    reading: "Shareholding is not on this file.",
    standard: SHARE_STANDARD,
    caution: null,
  };
  if (!last) return empty;
  const since = first && first !== last ? first.quarter : last.quarter;
  const promoter = moveLine("Promoter", first && first !== last ? first.promoter : null, last.promoter, since);
  const fii = moveLine(
    "FII",
    first && first !== last ? first.foreignInstitutions : null,
    last.foreignInstitutions,
    since,
  );
  const dii = moveLine(
    "DII",
    first && first !== last ? groupSum([first.mutualFunds, first.insurance]) : null,
    groupSum([last.mutualFunds, last.insurance]),
    since,
  );
  const publicHolding = moveLine(
    "Public",
    first && first !== last ? first.retailAndOthers : null,
    last.retailAndOthers,
    since,
  );
  if ([promoter, fii, dii, publicHolding].every((line) => line.delta == null && line.text.endsWith("not on this file."))) return empty;
  let score = 5;
  if (last.promoter != null) {
    if (last.promoter >= 50) score += 2;
    else if (last.promoter >= 35) score += 1;
    else if (last.promoter < 20) score -= 2;
  }
  if (promoter.delta != null && promoter.delta <= -5) score -= 3;
  else if (promoter.delta != null && promoter.delta <= -2) score -= 2;
  else if (promoter.delta != null && promoter.delta >= 1) score += 1;
  for (const line of [fii, dii]) {
    if (line.delta != null && line.delta >= 1) score += 1;
    else if (line.delta != null && line.delta <= -2) score -= 1;
  }
  if (publicHolding.delta != null && publicHolding.delta <= -1) score += 1;
  else if (publicHolding.delta != null && publicHolding.delta >= 2) score -= 1;
  const publicNote =
    publicHolding.delta != null && publicHolding.delta <= -1 ? "A smaller public holding adds to this score." : null;
  return {
    id: "shareholding",
    group: "quantitative",
    label: "Shareholding",
    rated: true,
    score: Math.max(1, Math.min(10, score)),
    reading: [promoter.text, fii.text, dii.text, publicHolding.text, publicNote].filter((line): line is string => line != null).join(" "),
    standard: SHARE_STANDARD,
    caution: promoter.delta != null && promoter.delta <= -2 ? "Promoter holding is down." : null,
  };
}

function dividendPoint(file: StockFile): RatingPoint {
  const yieldPercent = file.snapshots.at(-1)?.fundamentals.dividendYield ?? null;
  const score =
    yieldPercent == null ? null : yieldPercent <= 0 ? 5 : yieldPercent < 0.5 ? 5 : yieldPercent <= 2 ? 7 : yieldPercent <= 5 ? 9 : 4;
  return {
    id: "dividend",
    group: "quantitative",
    label: "Dividend yield",
    rated: true,
    score,
    reading: yieldPercent == null ? "Dividend yield is not on this file." : `Dividend yield is ${round1(yieldPercent)}%.`,
    standard:
      "0.5% up to 2% is 7. 2% up to 5% is 9. No dividend is 5, because a growing company can fairly retain cash. Above 5% is 4, because a very high yield is often a fallen price.",
    caution: null,
  };
}

function compareMultiple(current: number, reference: number): number {
  if (current <= reference * 0.8) return 9;
  if (current <= reference) return 8;
  if (current <= reference * 1.25) return 6;
  if (current <= reference * 1.5) return 4;
  return 2;
}

function pePoint(file: StockFile): RatingPoint {
  const current = file.snapshots.at(-1)?.fundamentals.pe ?? null;
  const industry = file.snapshots.at(-1)?.fundamentals.industryPe ?? null;
  const median = file.pe?.median ?? null;
  const high = file.pe?.high ?? null;
  if (current == null || current <= 0) {
    return {
      id: "pe",
      group: "quantitative",
      label: "P/E",
      rated: true,
      score: null,
      reading: "Current P/E is not on this file.",
      standard:
        "Compared with this stock’s own median trailing P/E, and with the industry P/E when that is saved. At or below 0.8 times the reference is 9. At the reference is 8. 1.25 times is 6. 1.5 times is 4. Above that is 2. The two comparisons are averaged when both exist.",
      caution: null,
    };
  }
  const scores = [median != null && median > 0 ? compareMultiple(current, median) : null, industry != null && industry > 0 ? compareMultiple(current, industry) : null].filter(
    (value): value is number => value != null,
  );
  const reading = [
    `Current P/E is ${round1(current)}.`,
    median != null ? `Own median trailing P/E is ${round1(median)}.` : "Own median trailing P/E is not on the file.",
    high != null ? `All-time high trailing P/E on the file is ${round1(high)}.` : null,
    industry != null ? `Industry P/E is ${round1(industry)}.` : "Industry P/E is not on the file.",
  ]
    .filter((line): line is string => line != null)
    .join(" ");
  return {
    id: "pe",
    group: "quantitative",
    label: "P/E",
    rated: true,
    score: scores.length ? round0(average(scores)!) : null,
    reading,
    standard:
      "Compared with this stock’s own median trailing P/E, and with the industry P/E when that is saved. At or below 0.8 times the reference is 9. At the reference is 8. 1.25 times is 6. 1.5 times is 4. Above that is 2. The two comparisons are averaged when both exist. Without either reference the point stays blank.",
    caution: null,
  };
}

function sizePoint(file: StockFile): RatingPoint {
  const cap = file.snapshots.at(-1)?.fundamentals.marketCapCrore ?? null;
  const band = cap == null ? null : cap >= 20000 ? "large" : cap >= 5000 ? "mid" : cap >= 1000 ? "small" : "micro";
  const risky = band === "micro";
  return {
    id: "size",
    group: "quantitative",
    label: "Market cap",
    rated: false,
    score: null,
    reading:
      cap == null || band == null
        ? "Market cap is not on this file."
        : `Market cap is ₹${round0(cap).toLocaleString("en-IN")} crore, ${band} on this scale.${risky ? " Below ₹1,000 crore is marked small and risky." : ""}`,
    standard:
      "Shown, not scored, and left out of the average. ₹20,000 crore or more is large. ₹5,000 crore is mid. ₹1,000 crore is small. Below ₹1,000 crore is micro and is marked small and risky, because a company that size is harder to trade and easier to misread.",
    caution: risky ? "Small and risky" : null,
  };
}

function marginTrendPoint(file: StockFile): RatingPoint {
  const years = file.snapshots.at(-1)?.years ?? [];
  const rows = years
    .filter((row) => row.revenue != null && row.revenue > 0 && row.profit != null && Number.isFinite(Number(row.year)))
    .map((row) => ({ year: row.year, margin: (row.profit! / row.revenue!) * 100 }));
  const steps: { to: string; delta: number }[] = [];
  for (let index = 1; index < rows.length; index += 1) {
    if (Number(rows[index].year) - Number(rows[index - 1].year) !== 1) continue;
    steps.push({ to: rows[index].year, delta: rows[index].margin - rows[index - 1].margin });
  }
  const downs = steps.filter((step) => step.delta < -1).length;
  const ups = steps.filter((step) => step.delta > 1).length;
  const score =
    steps.length < 2 ? null : downs === 0 && ups === steps.length ? 9 : downs === 0 ? 8 : downs === 1 ? 6 : downs >= steps.length / 2 ? 3 : 4;
  const latest = rows.at(-1);
  const reading = [
    latest ? `Latest net margin is ${round1(latest.margin)}% in ${latest.year}.` : "Net margin is not on this file.",
    steps.length === 0
      ? "Consecutive yearly margins are not on the file, so the trend is left out."
      : `Margin change in percentage points: ${steps.map((step) => `${step.to} ${step.delta > 0 ? "+" : ""}${round1(step.delta)}`).join(", ")}.${score == null ? " That is too short to score." : ""}`,
  ].join(" ");
  return {
    id: "margin-trend",
    group: "quantitative",
    label: "Margin trend",
    rated: true,
    score,
    reading,
    standard:
      "Net profit divided by revenue, year by year. A step up more than 1 percentage point is up, inside 1 point is flat, and down more than 1 point is down. At least two steps are required. Every step up is 9. No down step is 8. One down step is 6. Down steps in half or more of the series is 3. This is separate from whether profit rupees grew.",
    caution: null,
  };
}

function netWorthPoint(file: StockFile): RatingPoint {
  const years = file.snapshots.at(-1)?.years ?? [];
  const steps = yearlySteps(seriesRows(years, (row) => row.netWorth), true);
  const steady = consistencyScore(steps);
  return {
    id: "net-worth",
    group: "quantitative",
    label: "Net worth",
    rated: true,
    score: steady,
    reading:
      steps.length === 0
        ? "Consecutive yearly net worth is not on the file."
        : `Yearly net worth: ${stepText(steps)}.${steady == null ? " That is too short to score." : ` Consistency ${steady} of 10.`}`,
    standard: `${CONSISTENCY_STANDARD} A shrinking equity base can make ROE look stronger than the business is. A loss year, or net worth at or below zero, caps the score the same way as profit.`,
    caution: steps.at(-1)?.kind === "down" || steps.at(-1)?.kind === "loss" ? "Net worth has fallen." : null,
  };
}

function bookPoint(file: StockFile): RatingPoint {
  const fundamentals = file.snapshots.at(-1)?.fundamentals;
  const pb = fundamentals?.pb ?? null;
  const roe = fundamentals?.roe ?? null;
  if (pb == null || pb <= 0) {
    return {
      id: "pb",
      group: "quantitative",
      label: "Price to book",
      rated: true,
      score: null,
      reading: "Price to book is not on this file.",
      standard:
        "Compared with ROE divided by 15, a rough book value a 15% return would support. At or below 0.8 times that is 9. At it is 8. 1.5 times is 6. 2 times is 4. Above that is 2. Without ROE, 2 or below is 8, 4 is 6, 8 is 4, and above 8 is 3.",
      caution: null,
    };
  }
  if (roe == null || roe <= 0) {
    const score = pb <= 2 ? 8 : pb <= 4 ? 6 : pb <= 8 ? 4 : 3;
    return {
      id: "pb",
      group: "quantitative",
      label: "Price to book",
      rated: true,
      score,
      reading: `Price to book is ${round1(pb)}.${roe == null ? " ROE is not on the file, so this uses the cautious bands." : " ROE is not positive, so a premium to book scores lower."}`,
      standard:
        "Without a positive ROE, 2 or below is 8, 4 is 6, 8 is 4, and above 8 is 3. A high return can justify a higher multiple, and that comparison is used when ROE is on the file.",
      caution: null,
    };
  }
  const justified = roe / 15;
  const score = pb <= justified * 0.8 ? 9 : pb <= justified ? 8 : pb <= justified * 1.5 ? 6 : pb <= justified * 2 ? 4 : 2;
  return {
    id: "pb",
    group: "quantitative",
    label: "Price to book",
    rated: true,
    score,
    reading: `Price to book is ${round1(pb)}. ROE of ${round1(roe)}% would support about ${round1(justified)} times book at a 15% hurdle.`,
    standard:
      "ROE divided by 15 is the book multiple a 15% return would support. At or below 0.8 times that figure is 9. At it is 8. 1.5 times is 6. 2 times is 4. Above that is 2.",
    caution: null,
  };
}

const QUARTER_MONTHS: Record<string, number> = {
  Jan: 1,
  Feb: 2,
  Mar: 3,
  Apr: 4,
  May: 5,
  Jun: 6,
  Jul: 7,
  Aug: 8,
  Sep: 9,
  Oct: 10,
  Nov: 11,
  Dec: 12,
};

function quarterStamp(label: string): { month: number; year: number } | null {
  const match = /^([A-Za-z]{3})\s+'?(\d{2,4})$/.exec(label.trim());
  if (!match) return null;
  const month = QUARTER_MONTHS[match[1]];
  if (!month) return null;
  const raw = Number(match[2]);
  const year = raw < 100 ? 2000 + raw : raw;
  return { month, year };
}

function quarterPoint(file: StockFile): RatingPoint {
  const quarters = file.snapshots.at(-1)?.quarters ?? [];
  const latest = [...quarters].reverse().find((row) => row.revenue != null && row.revenue > 0);
  const latestStamp = latest ? quarterStamp(latest.quarter) : null;
  const prior =
    latest && latestStamp
      ? quarters.find((row) => {
          const stamp = quarterStamp(row.quarter);
          return stamp != null && stamp.month === latestStamp.month && stamp.year === latestStamp.year - 1 && row.revenue != null && row.revenue > 0;
        })
      : undefined;
  if (!latest || !prior || latest.revenue == null || prior.revenue == null) {
    return {
      id: "quarters",
      group: "quantitative",
      label: "Recent quarter",
      rated: true,
      score: null,
      reading: "A quarter and the same quarter a year earlier are not both on this file.",
      standard:
        "The latest quarter is compared with the same quarter a year earlier. Sales and profit use the same growth bands as yearly sales. The point averages the two when both can be measured. One quarter is not the whole business.",
      caution: null,
    };
  }
  const salesChange = ((latest.revenue - prior.revenue) / prior.revenue) * 100;
  const profitChange =
    latest.profit != null && prior.profit != null && prior.profit !== 0 ? ((latest.profit - prior.profit) / Math.abs(prior.profit)) * 100 : null;
  const parts = [growthScore(salesChange), profitChange == null ? null : growthScore(profitChange)].filter((value): value is number => value != null);
  return {
    id: "quarters",
    group: "quantitative",
    label: "Recent quarter",
    rated: true,
    score: parts.length ? round0(average(parts)!) : null,
    reading: [
      `Revenue ${prior.quarter} ${round1(prior.revenue)} to ${latest.quarter} ${round1(latest.revenue)} (${percentText(salesChange)}).`,
      profitChange == null || latest.profit == null || prior.profit == null
        ? "Profit for both quarters is not on the file."
        : `Profit ${round1(prior.profit)} to ${round1(latest.profit)} (${percentText(profitChange)}).`,
    ].join(" "),
    standard:
      "The latest quarter is compared with the same quarter a year earlier. Sales and profit use the same growth bands as yearly sales. The point averages the two when both can be measured. One quarter is not the whole business.",
    caution: null,
  };
}

function pegPoint(file: StockFile): RatingPoint {
  const pe = file.snapshots.at(-1)?.fundamentals.pe ?? null;
  const growth = file.snapshots.at(-1)?.growth;
  const rate = growth?.profitThreeYear ?? growth?.profitOneYear ?? null;
  const horizon = growth?.profitThreeYear != null ? "3-year" : "TTM";
  if (pe == null || pe <= 0 || rate == null) {
    return {
      id: "peg",
      group: "quantitative",
      label: "PEG",
      rated: true,
      score: null,
      reading: "P/E and profit growth are not both on this file.",
      standard:
        "P/E divided by the three-year profit growth, in percent, when that growth is above zero. The trailing year is used when the three-year figure is missing. At or below 1 is 9. 1.5 is 8. 2 is 6. 3 is 4. Above 3 is 2. Flat or falling profit is 3.",
      caution: null,
    };
  }
  if (rate <= 0) {
    return {
      id: "peg",
      group: "quantitative",
      label: "PEG",
      rated: true,
      score: 3,
      reading: `P/E is ${round1(pe)} and ${horizon} profit growth is ${percentText(rate)}. The multiple is not buying growth.`,
      standard: "Flat or falling profit scores 3. A low P/E on falling profit is not treated as cheap growth.",
      caution: null,
    };
  }
  const peg = pe / rate;
  const score = peg <= 1 ? 9 : peg <= 1.5 ? 8 : peg <= 2 ? 6 : peg <= 3 ? 4 : 2;
  return {
    id: "peg",
    group: "quantitative",
    label: "PEG",
    rated: true,
    score,
    reading: `P/E ${round1(pe)} divided by ${horizon} profit growth ${percentText(rate)} is ${round1(peg)}.`,
    standard:
      "P/E divided by the profit growth rate. At or below 1 is 9. 1.5 is 8. 2 is 6. 3 is 4. Above 3 is 2. The three-year rate is used when it is on the file.",
    caution: null,
  };
}

function qualitativePoint(file: StockFile, id: QualitativeId, label: string, standard: string): RatingPoint {
  const mark: QualitativeMark | undefined = file.ratings?.[id];
  const score = mark?.score ?? null;
  const note = mark?.note?.trim() ?? "";
  const summary = id === "business" ? file.snapshots.at(-1)?.profile?.businessSummary : null;
  return {
    id,
    group: "qualitative",
    label,
    rated: true,
    score,
    reading: note || (summary ? summary : "Not scored yet."),
    standard,
    caution: null,
  };
}

export function rateStock(file: StockFile): StockRating {
  const points: RatingPoint[] = [
    sizePoint(file),
    salesPoint(file),
    profitPoint(file),
    marginTrendPoint(file),
    blankPoint(
      "operating-margin",
      "Operating profit margin",
      "15% or more would be 8, 10% would be 6, and below 5% would be 3. Operating profit is not in the saved Groww statements, so this point stays blank.",
    ),
    roePoint(file),
    netWorthPoint(file),
    debtPoint(file),
    blankPoint(
      "interest-cover",
      "Interest cover",
      "Profit covering interest three times or more would be 8, and below one time would be 2. Interest is not in the saved statements, so this point stays blank. Debt to equity does not show whether the interest can be paid.",
    ),
    blankPoint(
      "fixed-assets",
      "Fixed assets",
      "The standard would look at whether assets grew in line with sales, not at the rupee size alone. Fixed assets are not in the saved statements, so this point stays blank.",
    ),
    blankPoint(
      "operating-cash",
      "Cash from operations",
      "Cash from operations at or above net profit over several years would be 8. Cash well below profit would be 3. That line is not in the saved statements, so this point stays blank.",
    ),
    sharePoint(file),
    blankPoint(
      "pledge",
      "Promoter pledge",
      "No pledge would be 9. A pledge above 20% of the promoter holding would be 3, because those shares can be sold by a lender. Pledge is not in the saved shareholding, so this point stays blank.",
      "Promoter pledge is not on this file.",
    ),
    dividendPoint(file),
    pePoint(file),
    bookPoint(file),
    pegPoint(file),
    quarterPoint(file),
    ...QUALITATIVE_POINTS.map((point) => qualitativePoint(file, point.id, point.label, point.standard)),
  ];
  const counted = points.filter((point) => point.rated);
  const scored = counted.filter((point) => point.score != null);
  return {
    score: scored.length ? round1(average(scored.map((point) => point.score!))!) : null,
    scored: scored.length,
    total: counted.length,
    points,
  };
}
