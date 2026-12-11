import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function repoRoot(): string {
  const fromSource = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
  for (const dir of [process.cwd(), fromSource]) {
    if (existsSync(path.join(dir, "data", "reports")) || existsSync(path.join(dir, "packages", "domain", "flows", "fii-dii.json"))) {
      return dir;
    }
  }
  return fromSource;
}

/** Locations of the JSON files. These are the live reads when MongoDB is not configured. */
export function stockFile(symbol: string): string {
  return path.join(repoRoot(), "data", "stocks", `${symbol}.json`);
}

export function stocksDir(): string {
  return path.join(repoRoot(), "data", "stocks");
}

export function paperBookFile(): string {
  return path.join(repoRoot(), "data", "paper", "book.json");
}

export function holdingNotesFile(): string {
  return path.join(repoRoot(), "data", "holdings", "notes.json");
}

export function reportsDir(): string {
  return path.join(repoRoot(), "data", "reports");
}

export function reportFile(date: string): string {
  return path.join(repoRoot(), "data", "reports", `${date}.json`);
}

export function flowBookFile(): string {
  return path.join(repoRoot(), "packages", "domain", "flows", "fii-dii.json");
}
