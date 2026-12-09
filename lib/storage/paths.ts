import path from "node:path";

/** Locations of the JSON documents this desk saves. A later database replaces the store, not these names. */
export function stockFile(symbol: string): string {
  return path.join(process.cwd(), "data", "stocks", `${symbol}.json`);
}

export function stocksDir(): string {
  return path.join(process.cwd(), "data", "stocks");
}

export function paperBookFile(): string {
  return path.join(process.cwd(), "data", "paper", "book.json");
}

export function holdingNotesFile(): string {
  return path.join(process.cwd(), "data", "holdings", "notes.json");
}

export function reportsDir(): string {
  return path.join(process.cwd(), "data", "reports");
}

export function reportFile(date: string): string {
  return path.join(process.cwd(), "data", "reports", `${date}.json`);
}

export function flowBookFile(): string {
  return path.join(process.cwd(), "lib", "flows", "fii-dii.json");
}
