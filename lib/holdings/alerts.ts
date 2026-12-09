import { ALERT_KINDS, type StockAlert, type StockAlertKind } from "@/lib/stocks/types";

export class AlertInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AlertInputError";
  }
}

export interface AlertDraft {
  kind: StockAlertKind;
  percent: number | null;
  pe: number | null;
}

export interface HoldingQuote {
  last: number | null;
  pe: number | null;
  newsTitles: string[];
  results: { date: string; title: string }[];
  dividends: { exDate: string }[];
}

export interface AlertFire {
  id: string;
  text: string;
}

const MAX_ALERTS = 8;
const NEWS_HORIZON_DAYS = 14;

export function parseAlertChange(value: unknown): { add?: AlertDraft; remove?: string } {
  if (!value || typeof value !== "object") throw new AlertInputError("Send an alert to add or remove.");
  const record = value as { add?: unknown; remove?: unknown };
  if (typeof record.remove === "string" && record.remove.trim()) return { remove: record.remove.trim() };
  if (!record.add || typeof record.add !== "object") throw new AlertInputError("Send an alert to add or remove.");
  const draft = record.add as { kind?: unknown; percent?: unknown; pe?: unknown };
  if (typeof draft.kind !== "string" || !(ALERT_KINDS as readonly string[]).includes(draft.kind)) {
    throw new AlertInputError("Alert type must be a price move, a P/E level, or news.");
  }
  const kind = draft.kind as StockAlertKind;
  const percent = draft.percent == null || draft.percent === "" ? null : Number(draft.percent);
  const pe = draft.pe == null || draft.pe === "" ? null : Number(draft.pe);
  if (kind === "drop" || kind === "rise") {
    if (percent == null || !Number.isFinite(percent) || percent <= 0 || percent > 90) {
      throw new AlertInputError("The price move has to be above 0 and at most 90 percent.");
    }
  }
  if (kind === "pe-below" || kind === "pe-above") {
    if (pe == null || !Number.isFinite(pe) || pe <= 0 || pe > 10000) {
      throw new AlertInputError("The P/E level has to be above 0.");
    }
  }
  return { add: { kind, percent: percent != null && Number.isFinite(percent) ? percent : null, pe: pe != null && Number.isFinite(pe) ? pe : null } };
}

export function buildAlert(
  draft: AlertDraft,
  context: { last: number | null; date: string; titles: string[]; nowIso: string; existing?: number },
): StockAlert {
  if ((context.existing ?? 0) >= MAX_ALERTS) throw new AlertInputError("Eight alerts is the limit on one stock.");
  if ((draft.kind === "drop" || draft.kind === "rise") && !(context.last != null && context.last > 0)) {
    throw new AlertInputError("This stock has no price to anchor a move alert. Refresh the file first.");
  }
  return {
    id: `al-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    kind: draft.kind,
    percent: draft.kind === "drop" || draft.kind === "rise" ? draft.percent : null,
    anchorPrice: draft.kind === "drop" || draft.kind === "rise" ? context.last : null,
    anchorDate: draft.kind === "drop" || draft.kind === "rise" ? context.date : null,
    pe: draft.kind === "pe-below" || draft.kind === "pe-above" ? draft.pe : null,
    seenTitles: draft.kind === "news" ? context.titles.slice(0, 30).map((title) => title.slice(0, 240)) : [],
    armedAt: context.nowIso,
  };
}

export function alertLabel(alert: StockAlert): string {
  if (alert.kind === "drop") return `Down ${alert.percent}% from ${priceText(alert.anchorPrice)}`;
  if (alert.kind === "rise") return `Up ${alert.percent}% from ${priceText(alert.anchorPrice)}`;
  if (alert.kind === "pe-below") return `P/E at or below ${alert.pe}`;
  if (alert.kind === "pe-above") return `P/E at or above ${alert.pe}`;
  return "New headline, result, or dividend";
}

export function evaluateAlerts(alerts: StockAlert[], quote: HoldingQuote, today: string): AlertFire[] {
  return alerts.flatMap((alert) => {
    const text = evaluateAlert(alert, quote, today);
    return text ? [{ id: alert.id, text }] : [];
  });
}

function evaluateAlert(alert: StockAlert, quote: HoldingQuote, today: string): string | null {
  if (alert.kind === "drop" || alert.kind === "rise") {
    if (quote.last == null || alert.anchorPrice == null || alert.anchorPrice <= 0 || alert.percent == null) return null;
    const move = ((quote.last - alert.anchorPrice) / alert.anchorPrice) * 100;
    if (alert.kind === "drop" && move <= -alert.percent) {
      return `Down ${Math.abs(move).toFixed(1)}% from ${priceText(alert.anchorPrice)} on ${alert.anchorDate ?? "the day it was set"}`;
    }
    if (alert.kind === "rise" && move >= alert.percent) {
      return `Up ${move.toFixed(1)}% from ${priceText(alert.anchorPrice)} on ${alert.anchorDate ?? "the day it was set"}`;
    }
    return null;
  }
  if (alert.kind === "pe-below" || alert.kind === "pe-above") {
    if (quote.pe == null || alert.pe == null) return null;
    if (alert.kind === "pe-below" && quote.pe <= alert.pe) return `P/E ${quote.pe} is at or below ${alert.pe}`;
    if (alert.kind === "pe-above" && quote.pe >= alert.pe) return `P/E ${quote.pe} is at or above ${alert.pe}`;
    return null;
  }
  const fresh = quote.newsTitles.find((title) => title && !alert.seenTitles.includes(title));
  if (fresh) return `New headline: ${fresh.slice(0, 140)}`;
  const result = quote.results.find((item) => withinHorizon(today, item.date));
  if (result) return `Results on ${result.date}${result.title ? `: ${result.title}` : ""}`;
  const dividend = quote.dividends.find((item) => withinHorizon(today, item.exDate));
  if (dividend) return `Dividend ex-date ${dividend.exDate}`;
  return null;
}

function withinHorizon(today: string, date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const days = utcDay(date) - utcDay(today);
  return days >= 0 && days <= NEWS_HORIZON_DAYS;
}

function utcDay(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

function priceText(price: number | null): string {
  if (price == null || !Number.isFinite(price)) return "the saved price";
  return `₹${price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
