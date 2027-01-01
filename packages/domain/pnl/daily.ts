/** Weekday season from 1 Oct 2026 through 31 Mar 2027. Weekends are never plotted, except a named special session. */
export const SEASON_START = "2026-10-01";
export const SEASON_END = "2027-03-31";

/**
 * Weekday closures from the NSE 2026 holiday circular, plus Republic Day 2027.
 * NSE has not published the 2027 festival list, so those dates are not guessed.
 */
export const NSE_HOLIDAYS: Record<string, string> = {
  "2026-09-14": "Ganesh Chaturthi",
  "2026-10-02": "Mahatma Gandhi Jayanti",
  "2026-10-20": "Dussehra",
  "2026-11-10": "Diwali-Balipratipada",
  "2026-11-24": "Prakash Gurpurb Sri Guru Nanak Dev",
  "2026-12-25": "Christmas",
  "2027-01-26": "Republic Day",
};

/**
 * Sessions outside the regular weekday list. Muhurat is the Diwali evening session.
 * Cash FII/DII still follows regular trading days only.
 */
export const SPECIAL_SESSIONS: Record<string, string> = {
  "2026-11-08": "Muhurat trading",
};

/** Capital line, in ₹ lakhs. 2 Nov 2026 is the base. Every other day moves by the P&L change since that day. */
export const CAPITAL_BASE_LAKH = 75.65;
export const CAPITAL_ANCHOR = "2026-11-02";
/**
 * Money added to or taken out of capital, in ₹ lakhs. A negative number is taken out.
 * It applies from that date onward. Later P&L changes still move the total.
 */
export const CAPITAL_ADJUSTMENTS: Record<string, number> = {
  "2026-11-09": -0.5,
  "2026-12-08": -1.43,
};

/** Why an adjustment was made. Shown on that day's capital mark. */
export const CAPITAL_ADJUSTMENT_NOTES: Record<string, string> = {
  "2026-12-08": "Gold fall and expenses",
};

/**
 * Salary already counted inside that month's capital, in ₹ lakhs.
 * October includes both chunks. November includes one. From December both have been credited.
 */
export const CAPITAL_SALARY_EXTRA: Record<string, number> = {
  "2026-10": 7.4,
  "2026-11": 3.7,
};

/** First session of the month, where one 3.70 chunk is treated as salary credited. */
export const CAPITAL_SALARY_CREDITS: { date: string; amount: number }[] = [
  { date: "2026-11-02", amount: 3.7 },
  { date: "2026-12-01", amount: 3.7 },
];

/** Zerodha client ids whose cumulative P&L is drawn beside the combined total. */
export const PNL_ACCOUNTS = ["NW0560", "SG3752"] as const;

export type PnlAccount = (typeof PNL_ACCOUNTS)[number];

/**
 * Cumulative P&L from 1 April for each account, in ₹ lakhs.
 * A day is stored only when both accounts were supplied. The pair sums to that day's combined total.
 */
export const SEEDED_ACCOUNT_PNL: Record<string, Record<PnlAccount, number>> = {
  "2026-10-01": { NW0560: -7.15, SG3752: -13.70 },
  "2026-10-05": { NW0560: -6.90, SG3752: -13.40 },
  "2026-10-06": { NW0560: -6.40, SG3752: -12.95 },
  "2026-10-07": { NW0560: -6.75, SG3752: -12.95 },
  "2026-10-08": { NW0560: -7.65, SG3752: -13.30 },
  "2026-10-09": { NW0560: -7.25, SG3752: -12.95 },
  "2026-10-12": { NW0560: -7.45, SG3752: -13.15 },
  "2026-10-13": { NW0560: -7.00, SG3752: -12.45 },
  "2026-10-14": { NW0560: -7.20, SG3752: -12.75 },
  "2026-10-15": { NW0560: -6.95, SG3752: -12.90 },
  "2026-10-16": { NW0560: -7.10, SG3752: -12.40 },
  "2026-10-19": { NW0560: -7.10, SG3752: -12.90 },
  "2026-10-21": { NW0560: -7.20, SG3752: -13.45 },
  "2026-10-22": { NW0560: -7.25, SG3752: -13.60 },
  "2026-10-23": { NW0560: -7.45, SG3752: -14.20 },
  "2026-10-26": { NW0560: -7.05, SG3752: -13.65 },
  "2026-10-27": { NW0560: -7.20, SG3752: -13.55 },
  "2026-10-28": { NW0560: -7.05, SG3752: -13.45 },
  "2026-10-29": { NW0560: -6.85, SG3752: -12.80 },
  "2026-10-30": { NW0560: -6.85, SG3752: -12.80 },
  "2026-11-02": { NW0560: -7.05, SG3752: -12.86 },
  "2026-11-03": { NW0560: -7.22, SG3752: -12.86 },
  "2026-11-04": { NW0560: -7.47, SG3752: -12.86 },
  "2026-11-05": { NW0560: -8.58, SG3752: -13.69 },
  "2026-11-06": { NW0560: -9.6, SG3752: -14.5 },
  "2026-11-08": { NW0560: -9.77, SG3752: -13.61 },
  "2026-11-09": { NW0560: -9.69, SG3752: -13.32 },
  "2026-11-11": { NW0560: -10.12, SG3752: -13.35 },
  "2026-11-12": { NW0560: -10.04, SG3752: -12.96 },
  "2026-11-13": { NW0560: -10.20, SG3752: -12.59 },
  "2026-11-16": { NW0560: -10.62, SG3752: -11.88 },
  "2026-11-17": { NW0560: -10.62, SG3752: -11.61 },
  "2026-11-18": { NW0560: -10.62, SG3752: -11.91 },
  "2026-11-19": { NW0560: -10.53, SG3752: -11.54 },
  "2026-11-20": { NW0560: -10.52, SG3752: -12.36 },
  "2026-11-23": { NW0560: -10.99, SG3752: -13.85 },
  "2026-11-25": { NW0560: -10.08, SG3752: -12.28 },
  "2026-11-26": { NW0560: -9.95, SG3752: -11.97 },
  "2026-11-27": { NW0560: -10.22, SG3752: -12.12 },
  "2026-11-30": { NW0560: -9.87, SG3752: -11.8 },
  "2026-12-01": { NW0560: -9.65, SG3752: -11.58 },
  "2026-12-02": { NW0560: -9.79, SG3752: -11.93 },
  "2026-12-03": { NW0560: -9.48, SG3752: -11.70 },
  "2026-12-04": { NW0560: -9.40, SG3752: -11.56 },
  "2026-12-07": { NW0560: -9.21, SG3752: -11.40 },
  "2026-12-08": { NW0560: -9.43, SG3752: -11.45 },
  "2026-12-09": { NW0560: -9.54, SG3752: -11.43 },
  "2026-12-10": { NW0560: -10.26, SG3752: -11.51 },
  "2026-12-11": { NW0560: -11.20, SG3752: -11.44 },
  "2026-12-14": { NW0560: -11.31, SG3752: -11.48 },
  "2026-12-15": { NW0560: -11.56, SG3752: -10.98 },
  "2026-12-16": { NW0560: -11.66, SG3752: -11.73 },
  "2026-12-17": { NW0560: -11.41, SG3752: -11.78 },
  "2026-12-18": { NW0560: -11.15, SG3752: -11.21 },
  "2026-12-21": { NW0560: -11.36, SG3752: -11.48 },
  "2026-12-22": { NW0560: -11.40, SG3752: -11.78 },
  "2026-12-23": { NW0560: -11.36, SG3752: -11.60 },
  "2026-12-24": { NW0560: -11.46, SG3752: -12.23 },
  "2026-12-28": { NW0560: -11.30, SG3752: -11.99 },
  "2026-12-29": { NW0560: -11.34, SG3752: -12.09 },
  "2026-12-30": { NW0560: -11.46, SG3752: -13.02 },
  "2026-12-31": { NW0560: -11.41, SG3752: -12.85 },
  "2027-01-01": { NW0560: -11.38, SG3752: -12.46 },
};

/** Cumulative P&L from 1 April, in ₹ lakhs. Every supplied figure is a loss. */
export const SEEDED_DAILY_PNL: Record<string, number> = {
  "2026-10-01": -20.85,
  "2026-10-05": -20.3,
  "2026-10-06": -19.35,
  "2026-10-07": -19.7,
  "2026-10-08": -20.95,
  "2026-10-09": -20.2,
  "2026-10-12": -20.6,
  "2026-10-13": -19.45,
  "2026-10-14": -19.95,
  "2026-10-15": -19.85,
  "2026-10-16": -19.5,
  "2026-10-19": -20,
  "2026-10-21": -20.65,
  "2026-10-22": -20.85,
  "2026-10-23": -21.65,
  "2026-10-26": -20.70,
  "2026-10-27": -20.75,
  "2026-10-28": -20.50,
  "2026-10-29": -19.65,
  "2026-10-30": -19.65,
  "2026-11-02": -19.91,
  "2026-11-03": -20.08,
  "2026-11-04": -20.33,
  "2026-11-05": -22.27,
  "2026-11-06": -24.1,
  "2026-11-08": -23.38,
  "2026-11-09": -23.01,
  "2026-11-11": -23.47,
  "2026-11-12": -23.00,
  "2026-11-13": -22.79,
  "2026-11-16": -22.50,
  "2026-11-17": -22.23,
  "2026-11-18": -22.53,
  "2026-11-19": -22.07,
  "2026-11-20": -22.88,
  "2026-11-23": -24.84,
  "2026-11-25": -22.36,
  "2026-11-26": -21.92,
  "2026-11-27": -22.34,
  "2026-11-30": -21.67,
  "2026-12-01": -21.23,
  "2026-12-02": -21.72,
  "2026-12-03": -21.18,
  "2026-12-04": -20.96,
  "2026-12-07": -20.61,
  "2026-12-08": -20.88,
  "2026-12-09": -20.97,
  "2026-12-10": -21.77,
  "2026-12-11": -22.64,
  "2026-12-14": -22.79,
  "2026-12-15": -22.54,
  "2026-12-16": -23.39,
  "2026-12-17": -23.19,
  "2026-12-18": -22.36,
  "2026-12-21": -22.84,
  "2026-12-22": -23.18,
  "2026-12-23": -22.96,
  "2026-12-24": -23.69,
  "2026-12-28": -23.29,
  "2026-12-29": -23.43,
  "2026-12-30": -24.48,
  "2026-12-31": -24.26,
  "2027-01-01": -23.84,
};

export interface DailyPnlPoint {
  date: string;
  pnl: number | null;
}

export function addCalendarDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function weekdayIndex(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function isWeekday(iso: string): boolean {
  const day = weekdayIndex(iso);
  return day !== 0 && day !== 6;
}

export function buildDailySeries(entries: Record<string, number>): DailyPnlPoint[] {
  const points: DailyPnlPoint[] = [];
  for (let date = SEASON_START; date <= SEASON_END; date = addCalendarDays(date, 1)) {
    if ((!isWeekday(date) && !SPECIAL_SESSIONS[date]) || NSE_HOLIDAYS[date]) continue;
    const pnl = entries[date];
    points.push({ date, pnl: typeof pnl === "number" && Number.isFinite(pnl) ? pnl : null });
  }
  return points;
}

export interface SignedPnlPoint {
  x: number;
  date: string;
  pnl: number | null;
  loss: number | null;
  gain: number | null;
  /** Base on 2 Nov, plus the P&L change since that day, plus adjustments up to this day. */
  capital: number | null;
  /** Money added or removed on this date only. Negative is taken out. */
  adjustment: number | null;
  /** Reason for this date's adjustment, when one was recorded. */
  adjustmentNote: string | null;
  /** Salary credited on this date. The month before still has that chunk counted as extra. */
  salary: number | null;
  crossing: boolean;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Sum of capital added or removed on or before this date. */
export function capitalAdjustmentsThrough(date: string, adjustments: Record<string, number>): number {
  return round2(
    Object.entries(adjustments).reduce((sum, [day, amount]) => (day <= date && Number.isFinite(amount) ? sum + amount : sum), 0),
  );
}

/** Extra salary still inside this month's capital. */
export function salaryExtra(date: string, extra: Record<string, number> = CAPITAL_SALARY_EXTRA): number {
  const amount = extra[date.slice(0, 7)];
  return typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
}

/** Capital for one weekday. Needs that day’s P&L and the 2 Nov P&L. Adjustments already made stay in the total. */
export function capitalValue(pnl: number | null, anchorPnl: number | null, adjustment = 0): number | null {
  if (pnl == null || anchorPnl == null) return null;
  return round2(CAPITAL_BASE_LAKH + (pnl - anchorPnl) + adjustment);
}

function signedValue(pnl: number | null): { loss: number | null; gain: number | null } {
  if (pnl == null) return { loss: null, gain: null };
  if (pnl < 0) return { loss: pnl, gain: null };
  if (pnl > 0) return { loss: null, gain: pnl };
  return { loss: 0, gain: 0 };
}

/** Splits the running total so the line can be red below zero and green above it. */
export function signedProgressSeries(
  points: DailyPnlPoint[],
  adjustments: Record<string, number> = CAPITAL_ADJUSTMENTS,
  notes: Record<string, string> = CAPITAL_ADJUSTMENT_NOTES,
  extra: Record<string, number> = CAPITAL_SALARY_EXTRA,
  credits: { date: string; amount: number }[] = CAPITAL_SALARY_CREDITS,
): SignedPnlPoint[] {
  const anchorPnl = points.find((point) => point.date === CAPITAL_ANCHOR)?.pnl ?? null;
  const rows: SignedPnlPoint[] = points.map((point, index) => {
    const booked = adjustments[point.date];
    const adjustment = typeof booked === "number" && Number.isFinite(booked) ? booked : null;
    const note = notes[point.date]?.trim();
    const raw = capitalValue(point.pnl, anchorPnl, capitalAdjustmentsThrough(point.date, adjustments));
    const salary = credits.find((item) => item.date === point.date)?.amount ?? null;
    return {
      x: index,
      date: point.date,
      pnl: point.pnl,
      capital: raw == null ? null : round2(raw - salaryExtra(point.date, extra)),
      adjustment,
      adjustmentNote: adjustment != null && note ? note : null,
      salary,
      crossing: false,
      ...signedValue(point.pnl),
    };
  });
  const crossings: SignedPnlPoint[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const left = points[index]?.pnl;
    const right = points[index + 1]?.pnl;
    if (left == null || right == null || left === 0 || right === 0) continue;
    if ((left < 0 && right > 0) || (left > 0 && right < 0)) {
      const share = Math.abs(left) / (Math.abs(left) + Math.abs(right));
      crossings.push({
        x: index + share,
        date: points[index]?.date ?? "",
        pnl: 0,
        loss: 0,
        gain: 0,
        capital: null,
        adjustment: null,
        adjustmentNote: null,
        salary: null,
        crossing: true,
      });
    }
  }
  return [...rows, ...crossings].sort((left, right) => left.x - right.x);
}

/** Latest cumulative total, and how far it has moved since the first entered day. */
export function progressSummary(points: DailyPnlPoint[]): { latest: number | null; asOf: string | null; change: number | null; count: number } {
  const known = points.filter((point) => point.pnl != null);
  const first = known[0];
  const last = known[known.length - 1];
  if (!first || !last || first.pnl == null || last.pnl == null) {
    return { latest: null, asOf: null, change: null, count: 0 };
  }
  return { latest: last.pnl, asOf: last.date, change: round2(last.pnl - first.pnl), count: known.length };
}

/** How far the latest figure has moved from the 1 Oct reading. */
export function movedSince(latest: number | null | undefined, opening: number | null | undefined): number | null {
  if (latest == null || opening == null || !Number.isFinite(latest) || !Number.isFinite(opening)) return null;
  return round2(latest - opening);
}
