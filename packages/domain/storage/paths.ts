import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

/** Locations of the JSON backup files. Saved documents themselves live in MongoDB. */
export function stockFile(symbol: string): string {
  return path.join(repoRoot, "data", "stocks", `${symbol}.json`);
}

export function stocksDir(): string {
  return path.join(repoRoot, "data", "stocks");
}

export function paperBookFile(): string {
  return path.join(repoRoot, "data", "paper", "book.json");
}

export function holdingNotesFile(): string {
  return path.join(repoRoot, "data", "holdings", "notes.json");
}

export function reportsDir(): string {
  return path.join(repoRoot, "data", "reports");
}

export function reportFile(date: string): string {
  return path.join(repoRoot, "data", "reports", `${date}.json`);
}

export function flowBookFile(): string {
  return path.join(repoRoot, "packages", "domain", "flows", "fii-dii.json");
}
