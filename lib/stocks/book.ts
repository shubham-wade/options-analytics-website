import { buildAlert, type AlertDraft } from "@/lib/holdings/alerts";
import { istParts } from "@/lib/time";
import { listJsonFiles, readJson, removeJson, writeJson } from "@/lib/storage/json-file";
import { stockFile, stocksDir } from "@/lib/storage/paths";
import {
  averageFromMinuteBars,
  companyIdentity,
  firstPrintOf,
  sortByHighlight,
  toStockSummary,
  parseCompanyExtras,
  parseFundamentals,
  parseGrowwPage,
  parseHolding,
  parseHoldings,
  parseLivePrice,
  parseStatements,
  publishedStatements,
} from "@/lib/stocks/parse";
import { loadPeHistory } from "@/lib/stocks/pe";
import { stockNotes } from "@/lib/stocks/reading";
import type { StockFile, StockHighlight, StockPrice, StockSnapshot, StockSummary } from "@/lib/stocks/types";

const GROWW = "https://groww.in";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export class StockError extends Error {
  constructor(
    readonly code: "invalid_symbol" | "invalid" | "not_found" | "source",
    message: string,
  ) {
    super(message);
  }
}

export function stockHttpStatus(error: StockError): number {
  if (error.code === "invalid_symbol" || error.code === "invalid") return 400;
  if (error.code === "not_found") return 404;
  return 502;
}

export function stockSymbol(value: string): string {
  const symbol = value.trim().toUpperCase();
  if (!/^[A-Z0-9-]{1,20}$/.test(symbol)) {
    throw new StockError("invalid_symbol", "Use the NSE symbol, for example SUZLON.");
  }
  return symbol;
}

export function istDateStamp(date: Date): string {
  const parts = istParts(date);
  const month = String(parts.month + 1).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
}

async function growwJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": UA },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new StockError("source", `The company feed returned ${response.status}.`);
  }
  return response.json() as Promise<unknown>;
}

async function findSearchId(symbol: string): Promise<{ searchId: string; title: string }> {
  const url = `${GROWW}/v1/api/search/v3/query/global/st_p_query?page=0&query=${encodeURIComponent(symbol)}&size=8`;
  const body = await growwJson(url);
  const content = (body as { data?: { content?: unknown[] } }).data?.content;
  if (!Array.isArray(content)) throw new StockError("not_found", `${symbol} was not found on the NSE feed.`);
  for (const item of content) {
    if (!item || typeof item !== "object") continue;
    const row = item as { entity_type?: string; nse_scrip_code?: string; search_id?: string; title?: string };
    if (row.entity_type === "Stocks" && row.nse_scrip_code === symbol && row.search_id) {
      return { searchId: row.search_id, title: row.title || symbol };
    }
  }
  throw new StockError("not_found", `${symbol} was not found as an NSE equity.`);
}

export async function readStock(symbol: string): Promise<StockFile | null> {
  return readJson<StockFile>(stockFile(stockSymbol(symbol)));
}

export async function removeStock(symbolInput: string): Promise<boolean> {
  return removeJson(stockFile(stockSymbol(symbolInput)));
}

export async function listStocks(): Promise<StockSummary[]> {
  const names = await listJsonFiles(stocksDir());
  const files = await Promise.all(names.map(async (name) => readStock(name.replace(/\.json$/, ""))));
  return sortByHighlight(files.filter((file): file is StockFile => file != null).map(toStockSummary));
}

async function growwStockPage(searchId: string): Promise<unknown | null> {
  try {
    const response = await fetch(`${GROWW}/stocks/${encodeURIComponent(searchId)}`, {
      headers: { Accept: "text/html", "User-Agent": UA },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const html = await response.text();
    const tag = html.indexOf('<script id="__NEXT_DATA__"');
    if (tag < 0) return null;
    const jsonStart = html.indexOf(">", tag);
    const jsonEnd = html.indexOf("</script>", jsonStart);
    if (jsonStart < 0 || jsonEnd < 0) return null;
    return JSON.parse(html.slice(jsonStart + 1, jsonEnd)) as unknown;
  } catch {
    return null;
  }
}

async function dayAverage(symbol: string): Promise<number | null> {
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}.NS?interval=1m&range=1d`,
      { headers: { Accept: "application/json", "User-Agent": UA }, cache: "no-store" },
    );
    if (!response.ok) return null;
    return averageFromMinuteBars(await response.json());
  } catch {
    return null;
  }
}

/** Latest NSE cash print. Does not write a stock file. */
export async function quoteEquity(symbolInput: string): Promise<StockPrice> {
  const symbol = stockSymbol(symbolInput);
  const live = await growwJson(
    `${GROWW}/v1/api/stocks_data/v1/tr_live_prices/exchange/NSE/segment/CASH/${encodeURIComponent(symbol)}/latest`,
  );
  return parseLivePrice(live, null, null);
}

export async function refreshStock(
  symbolInput: string,
  now = new Date(),
  priceOverride?: StockPrice | null,
): Promise<StockFile> {
  const symbol = stockSymbol(symbolInput);
  const existingPromise = readStock(symbol);
  const pePromise = loadPeHistory(symbol);
  const found = await findSearchId(symbol);
  const company = await growwJson(`${GROWW}/v1/api/stocks_data/v1/company/search_id/${encodeURIComponent(found.searchId)}`);
  const identity = companyIdentity(company);
  const record = company as { fundamentals?: unknown; shareHoldingPattern?: unknown };
  const fundamentals = parseFundamentals(record.fundamentals);
  const holding = parseHolding(record.shareHoldingPattern);
  const holdings = parseHoldings(record.shareHoldingPattern);
  const published = publishedStatements(company);
  const statements = parseStatements(published.statements);
  const extras = parseCompanyExtras(company);
  const page = parseGrowwPage((await growwStockPage(found.searchId)) ?? {});
  const savedOn = istDateStamp(now);
  const live = await growwJson(
    `${GROWW}/v1/api/stocks_data/v1/tr_live_prices/exchange/NSE/segment/CASH/${encodeURIComponent(symbol)}/latest`,
  );
  const growwPrice = parseLivePrice(live, identity.yearHigh, identity.yearLow);
  const barAverage = await dayAverage(symbol);
  if (barAverage != null) {
    growwPrice.average = barAverage;
    growwPrice.averageSource = "bars";
  }
  const price = priceOverride?.last != null
    ? {
        ...growwPrice,
        last: priceOverride.last,
        change: priceOverride.change,
        changePercent: priceOverride.changePercent,
        open: priceOverride.open ?? growwPrice.open,
        high: priceOverride.high ?? growwPrice.high,
        low: priceOverride.low ?? growwPrice.low,
        previousClose: priceOverride.previousClose ?? growwPrice.previousClose,
        volume: priceOverride.volume ?? growwPrice.volume,
        average: priceOverride.average ?? growwPrice.average,
        averageSource: priceOverride.average != null ? priceOverride.averageSource : growwPrice.averageSource,
        source: priceOverride.source,
      }
    : growwPrice;
  const existing = await existingPromise;
  let pe = (await pePromise) ?? existing?.pe ?? null;
  if (pe && fundamentals.pe != null && (pe.high == null || fundamentals.pe > pe.high)) {
    pe = { ...pe, high: fundamentals.pe };
  }
  const snapshot: StockSnapshot = {
    date: savedOn,
    savedAt: now.toISOString(),
    price,
    fundamentals,
    holding,
    holdings,
    years: statements.years,
    quarters: statements.quarters,
    accounts: published.accounts,
    profile: extras.profile,
    growth: extras.growth,
    peers: extras.peers,
    news: page.news,
    dividends: page.dividends,
    results: page.results,
    notes: stockNotes({
      price,
      fundamentals,
      years: statements.years,
      quarters: statements.quarters,
      growth: extras.growth,
      holdings,
      peers: extras.peers,
      dividends: page.dividends,
      results: page.results,
      news: page.news,
      asOf: savedOn,
    }),
  };
  const file: StockFile = {
    symbol,
    name: identity.name || found.title,
    isin: identity.isin,
    industry: identity.industry,
    exchange: "NSE",
    searchId: found.searchId,
    snapshots: [snapshot],
    firstPrint: firstPrintOf(existing, snapshot),
    highlight: existing?.highlight ?? "offwhite",
    comment: existing?.comment ?? null,
    alerts: existing?.alerts ?? null,
    pe,
    ratings: existing?.ratings ?? null,
  };
  await writeJson(stockFile(symbol), file);
  return file;
}

export async function patchStockFile(
  symbolInput: string,
  patch: {
    highlight?: StockHighlight | null;
    comment?: string | null;
    ratings?: StockFile["ratings"];
    alerts?: { add?: AlertDraft; remove?: string };
  },
): Promise<StockFile> {
  const symbol = stockSymbol(symbolInput);
  const file = await readStock(symbol);
  if (!file) throw new StockError("not_found", "This stock is not saved yet.");
  if ("highlight" in patch) file.highlight = patch.highlight ?? null;
  if ("comment" in patch) file.comment = patch.comment ? patch.comment : null;
  if (patch.ratings) file.ratings = { ...file.ratings, ...patch.ratings };
  if (patch.alerts?.remove) {
    file.alerts = (file.alerts ?? []).filter((alert) => alert.id !== patch.alerts?.remove);
  }
  if (patch.alerts?.add) {
    const now = new Date();
    const snap = file.snapshots[file.snapshots.length - 1] ?? null;
    let last = snap?.price.last ?? null;
    const kind = patch.alerts.add.kind;
    if (kind === "drop" || kind === "rise") {
      try {
        const live = await quoteEquity(symbol);
        if (live.last != null) last = live.last;
      } catch {
        // The saved print anchors the rule when the live quote fails.
      }
    }
    const alert = buildAlert(patch.alerts.add, {
      last,
      date: istDateStamp(now),
      titles: (snap?.news ?? []).map((item) => item.title),
      nowIso: now.toISOString(),
      existing: file.alerts?.length ?? 0,
    });
    file.alerts = [...(file.alerts ?? []), alert];
  }
  await writeJson(stockFile(symbol), file);
  return file;
}

export async function setStockHighlight(symbolInput: string, highlight: StockHighlight | null): Promise<StockFile> {
  return patchStockFile(symbolInput, { highlight });
}
