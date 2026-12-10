import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Generic JSON files. Saved stocks, reports, cash, the paper book, holding
 * notes, and P&L days live in MongoDB. This module remains for tests and for
 * reading a file that is not one of those documents.
 */

function missingFile(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "ENOENT");
}

/** Missing file is null. A file that is not valid JSON throws. */
export async function readJson<T>(file: string): Promise<T | null> {
  try {
    const raw = await readFile(file, "utf8");
    return JSON.parse(raw) as T;
  } catch (error) {
    if (missingFile(error)) return null;
    throw error;
  }
}

/** Any missing or unreadable file is null. Used where a bad cache must not block the page. */
export async function readJsonSoft<T>(file: string): Promise<T | null> {
  try {
    return await readJson<T>(file);
  } catch {
    return null;
  }
}

export async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

/** File names that end in `.json`. A missing directory is an empty list. */
export async function listJsonFiles(dir: string): Promise<string[]> {
  try {
    const names = await readdir(dir);
    return names.filter((name) => name.endsWith(".json"));
  } catch (error) {
    if (missingFile(error)) return [];
    throw error;
  }
}

/** True when a file was removed. False when it was already gone. */
export async function removeJson(file: string): Promise<boolean> {
  try {
    await unlink(file);
    return true;
  } catch (error) {
    if (missingFile(error)) return false;
    throw error;
  }
}
