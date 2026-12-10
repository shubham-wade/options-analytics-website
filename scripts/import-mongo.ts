import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  CAPITAL_ADJUSTMENT_NOTES,
  CAPITAL_ADJUSTMENTS,
  SEEDED_ACCOUNT_PNL,
  SEEDED_DAILY_PNL,
} from "@/lib/pnl/daily";
import {
  writeFlowDoc,
  writeNotesDoc,
  writePaperDoc,
  writePnlDay,
  writeReportDoc,
  writeStockDoc,
} from "@/lib/storage/documents";
import { closeMongo } from "@/lib/storage/mongo";
import type { FlowBook } from "@/lib/flows/fii-dii";
import type { HoldingNotesFile } from "@/lib/holdings/notes";
import type { PaperBook } from "@/lib/paper/lots";
import type { MarketReport } from "@/lib/report/types";
import type { StockFile } from "@/lib/stocks/types";

function loadLocalEnv(): void {
  const file = path.join(process.cwd(), ".env.local");
  let text = "";
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2];
  }
}

function readJsonFile<T>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

async function main(): Promise<void> {
  loadLocalEnv();
  if (!process.env.MONGODB_URI) process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/nifty-risk-lab";

  const stocksDir = path.join(process.cwd(), "data", "stocks");
  const stockNames = readdirSync(stocksDir).filter((name) => name.endsWith(".json"));
  for (const name of stockNames) {
    await writeStockDoc(readJsonFile<StockFile>(path.join(stocksDir, name)));
  }

  const reportsDir = path.join(process.cwd(), "data", "reports");
  const reportNames = readdirSync(reportsDir).filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name));
  for (const name of reportNames) {
    const report = readJsonFile<MarketReport>(path.join(reportsDir, name));
    if (!report.asOf) report.asOf = name.slice(0, 10);
    await writeReportDoc(report);
  }

  await writeFlowDoc(readJsonFile<FlowBook>(path.join(process.cwd(), "packages", "domain", "flows", "fii-dii.json")));

  const paperPath = path.join(process.cwd(), "data", "paper", "book.json");
  try {
    await writePaperDoc(readJsonFile<PaperBook>(paperPath));
  } catch {
    await writePaperDoc({ lots: [] });
  }

  const notesPath = path.join(process.cwd(), "data", "holdings", "notes.json");
  try {
    await writeNotesDoc(readJsonFile<HoldingNotesFile>(notesPath));
  } catch {
    await writeNotesDoc({ symbols: {} });
  }

  const dates = Object.keys(SEEDED_DAILY_PNL);
  for (const date of dates) {
    const pnl = SEEDED_DAILY_PNL[date];
    if (typeof pnl !== "number") continue;
    await writePnlDay({
      date,
      pnl,
      accounts: SEEDED_ACCOUNT_PNL[date] ?? null,
      capitalAdjustment: typeof CAPITAL_ADJUSTMENTS[date] === "number" ? CAPITAL_ADJUSTMENTS[date] : null,
      capitalNote: CAPITAL_ADJUSTMENT_NOTES[date] ?? null,
    });
  }

  console.log(
    `Imported ${stockNames.length} stocks, ${reportNames.length} reports, the cash series, the paper book, holding notes, and ${dates.length} P&L days.`,
  );
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Import failed.";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(() => closeMongo());
