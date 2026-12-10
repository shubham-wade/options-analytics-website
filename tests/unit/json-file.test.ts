import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { listJsonFiles, readJson, readJsonSoft, removeJson, writeJson } from "@/lib/storage/json-file";
import { flowBookFile, paperBookFile, reportFile, stockFile } from "@/lib/storage/paths";

describe("json documents", () => {
  let dir = "";

  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
    dir = "";
  });

  it("writes, reads, lists, and removes a document", async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "nrl-json-"));
    const file = path.join(dir, "nested", "note.json");
    expect(await readJson(file)).toBeNull();
    await writeJson(file, { ok: true });
    expect(await readJson<{ ok: boolean }>(file)).toEqual({ ok: true });
    expect(await listJsonFiles(path.dirname(file))).toEqual(["note.json"]);
    expect(await removeJson(file)).toBe(true);
    expect(await removeJson(file)).toBe(false);
    expect(await listJsonFiles(path.join(dir, "missing"))).toEqual([]);
  });

  it("treats a broken document as missing when the caller can continue", async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "nrl-json-"));
    const file = path.join(dir, "broken.json");
    await writeFile(file, "{", "utf8");
    await expect(readJson(file)).rejects.toThrow();
    expect(await readJsonSoft(file)).toBeNull();
  });

  it("keeps the current document locations", () => {
    const slash = (file: string) => file.replaceAll("\\", "/");
    expect(slash(stockFile("SUZLON"))).toMatch(/data\/stocks\/SUZLON\.json$/);
    expect(slash(paperBookFile())).toMatch(/data\/paper\/book\.json$/);
    expect(slash(reportFile("2026-11-27"))).toMatch(/data\/reports\/2026-11-27\.json$/);
    expect(slash(flowBookFile())).toMatch(/packages\/domain\/flows\/fii-dii\.json$/);
  });
});
