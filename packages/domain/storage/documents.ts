import type { FlowBook } from "@/lib/flows/fii-dii";
import flowSeed from "@/lib/flows/fii-dii.json";
import { CAPITAL_ADJUSTMENT_NOTES, CAPITAL_ADJUSTMENTS, SEEDED_ACCOUNT_PNL, SEEDED_DAILY_PNL } from "@/lib/pnl/daily";
import type { PaperBook } from "@/lib/paper/lots";
import type { MarketReport } from "@/lib/report/types";
import { listJsonFiles, readJson } from "@/lib/storage/json-file";
import { mongoConfigured } from "@/lib/storage/mongo";
import { flowBookFile, holdingNotesFile, paperBookFile, reportFile, reportsDir, stockFile, stocksDir } from "@/lib/storage/paths";
import type { StockAlert, StockFile } from "@/lib/stocks/types";

const STOCKS = "stocks";
const REPORTS = "reports";
const FLOWS = "flows";
const PAPER = "paper";
const NOTES = "holding_notes";
const PNL_DAYS = "pnl_days";

const FLOW_ID = "book";
const PAPER_ID = "book";
const NOTES_ID = "notes";

export interface PnlDay {
  date: string;
  pnl: number;
  accounts: { NW0560: number; SG3752: number } | null;
  capitalAdjustment: number | null;
  capitalNote: string | null;
}

type Doc<T> = T & { _id: string };

function strip<T>(doc: Doc<T> | null): T | null {
  if (!doc) return null;
  const { _id: _ignored, ...rest } = doc;
  return rest as T;
}

async function collection<T>(name: string) {
  const { getDb } = await import("@/lib/storage/mongo");
  return (await getDb()).collection<Doc<T>>(name);
}

function bundledFlows(): FlowBook {
  return structuredClone(flowSeed) as FlowBook;
}

function seededPnlDays(): PnlDay[] {
  return Object.keys(SEEDED_DAILY_PNL)
    .sort()
    .flatMap((date) => {
      const pnl = SEEDED_DAILY_PNL[date];
      if (typeof pnl !== "number") return [];
      const accounts = SEEDED_ACCOUNT_PNL[date];
      const split =
        accounts && typeof accounts.NW0560 === "number" && typeof accounts.SG3752 === "number"
          ? { NW0560: accounts.NW0560, SG3752: accounts.SG3752 }
          : null;
      const note = CAPITAL_ADJUSTMENT_NOTES[date];
      return [
        {
          date,
          pnl,
          accounts: split,
          capitalAdjustment: typeof CAPITAL_ADJUSTMENTS[date] === "number" ? CAPITAL_ADJUSTMENTS[date] : null,
          capitalNote: note?.trim() ? note : null,
        },
      ];
    });
}

export async function readStockDoc(symbol: string): Promise<StockFile | null> {
  if (!mongoConfigured()) return readJson<StockFile>(stockFile(symbol));
  const doc = await (await collection<StockFile>(STOCKS)).findOne({ _id: symbol });
  return strip(doc);
}

export async function writeStockDoc(file: StockFile): Promise<void> {
  if (!mongoConfigured()) return;
  await (await collection<StockFile>(STOCKS)).replaceOne({ _id: file.symbol }, file, { upsert: true });
}

export async function removeStockDoc(symbol: string): Promise<boolean> {
  if (!mongoConfigured()) return false;
  const result = await (await collection<StockFile>(STOCKS)).deleteOne({ _id: symbol });
  return result.deletedCount > 0;
}

export async function listStockDocs(): Promise<StockFile[]> {
  if (!mongoConfigured()) {
    const names = await listJsonFiles(stocksDir());
    const files = await Promise.all(names.map((name) => readJson<StockFile>(stockFile(name.replace(/\.json$/, "")))));
    return files.filter((file): file is StockFile => file != null);
  }
  const docs = await (await collection<StockFile>(STOCKS)).find({}).toArray();
  return docs.flatMap((doc) => {
    const file = strip(doc);
    return file ? [file] : [];
  });
}

export async function readReportDoc(date: string): Promise<MarketReport | null> {
  if (!mongoConfigured()) return readJson<MarketReport>(reportFile(date));
  const doc = await (await collection<MarketReport>(REPORTS)).findOne({ _id: date });
  return strip(doc);
}

export async function writeReportDoc(report: MarketReport): Promise<void> {
  if (!mongoConfigured()) return;
  await (await collection<MarketReport>(REPORTS)).replaceOne({ _id: report.asOf }, report, { upsert: true });
}

export async function listReportDates(): Promise<string[]> {
  if (!mongoConfigured()) {
    const names = await listJsonFiles(reportsDir());
    return names
      .map((name) => name.slice(0, 10))
      .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      .sort();
  }
  const docs = await (await collection<MarketReport>(REPORTS)).find({}, { projection: { _id: 1 } }).toArray();
  return docs
    .map((doc) => doc._id)
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort();
}

export async function readFlowDoc(): Promise<FlowBook | null> {
  if (!mongoConfigured()) {
    const saved = await readJson<FlowBook>(flowBookFile());
    return saved?.entries ? saved : bundledFlows();
  }
  const doc = await (await collection<FlowBook>(FLOWS)).findOne({ _id: FLOW_ID });
  return strip(doc);
}

export async function writeFlowDoc(book: FlowBook): Promise<void> {
  if (!mongoConfigured()) return;
  await (await collection<FlowBook>(FLOWS)).replaceOne({ _id: FLOW_ID }, book, { upsert: true });
}

export async function readPaperDoc(): Promise<PaperBook | null> {
  if (!mongoConfigured()) return readJson<PaperBook>(paperBookFile());
  const doc = await (await collection<PaperBook>(PAPER)).findOne({ _id: PAPER_ID });
  return strip(doc);
}

export async function writePaperDoc(book: PaperBook): Promise<void> {
  if (!mongoConfigured()) return;
  await (await collection<PaperBook>(PAPER)).replaceOne({ _id: PAPER_ID }, book, { upsert: true });
}

export interface StoredHoldingNotes {
  symbols: Record<string, { comment: string | null; alerts: StockAlert[] }>;
}

export async function readNotesDoc(): Promise<StoredHoldingNotes | null> {
  if (!mongoConfigured()) return readJson<StoredHoldingNotes>(holdingNotesFile());
  const doc = await (await collection<StoredHoldingNotes>(NOTES)).findOne({ _id: NOTES_ID });
  return strip(doc);
}

export async function writeNotesDoc(file: StoredHoldingNotes): Promise<void> {
  if (!mongoConfigured()) return;
  await (await collection<StoredHoldingNotes>(NOTES)).replaceOne({ _id: NOTES_ID }, file, { upsert: true });
}

export async function writePnlDay(day: PnlDay): Promise<void> {
  if (!mongoConfigured()) return;
  await (await collection<PnlDay>(PNL_DAYS)).replaceOne({ _id: day.date }, day, { upsert: true });
}

export async function listPnlDays(): Promise<PnlDay[]> {
  if (!mongoConfigured()) return seededPnlDays();
  const docs = await (await collection<PnlDay>(PNL_DAYS)).find({}).sort({ _id: 1 }).toArray();
  return docs.flatMap((doc) => {
    const date = doc._id;
    const pnl = typeof doc.pnl === "number" ? doc.pnl : null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || pnl == null) return [];
    const accounts = doc.accounts;
    const split =
      accounts && typeof accounts.NW0560 === "number" && typeof accounts.SG3752 === "number"
        ? { NW0560: accounts.NW0560, SG3752: accounts.SG3752 }
        : null;
    return [
      {
        date,
        pnl,
        accounts: split,
        capitalAdjustment: typeof doc.capitalAdjustment === "number" ? doc.capitalAdjustment : null,
        capitalNote: typeof doc.capitalNote === "string" && doc.capitalNote.trim() ? doc.capitalNote : null,
      },
    ];
  });
}
