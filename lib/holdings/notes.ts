import { readJson, writeJson } from "@/lib/storage/json-file";
import { holdingNotesFile } from "@/lib/storage/paths";
import { buildAlert, type AlertDraft } from "@/lib/holdings/alerts";
import type { StockAlert } from "@/lib/stocks/types";

export interface HoldingNote {
  comment: string | null;
  alerts: StockAlert[];
}

export interface HoldingNotesFile {
  symbols: Record<string, HoldingNote>;
}

export function emptyHoldingNotes(): HoldingNotesFile {
  return { symbols: {} };
}

export async function readHoldingNotes(): Promise<HoldingNotesFile> {
  const parsed = await readJson<HoldingNotesFile>(holdingNotesFile());
  if (!parsed || !parsed.symbols || typeof parsed.symbols !== "object") return emptyHoldingNotes();
  return { symbols: parsed.symbols };
}

export function applyHoldingNote(
  file: HoldingNotesFile,
  symbol: string,
  patch: { comment?: string | null; alerts?: { add?: AlertDraft; remove?: string } },
  context: { last: number | null; date: string; titles: string[]; nowIso: string },
): HoldingNotesFile {
  const current = file.symbols[symbol] ?? { comment: null, alerts: [] };
  let comment = current.comment;
  let alerts = [...current.alerts];
  if ("comment" in patch) comment = patch.comment ? patch.comment : null;
  if (patch.alerts?.remove) alerts = alerts.filter((alert) => alert.id !== patch.alerts?.remove);
  if (patch.alerts?.add) {
    alerts = [
      ...alerts,
      buildAlert(patch.alerts.add, {
        last: context.last,
        date: context.date,
        titles: context.titles,
        nowIso: context.nowIso,
        existing: alerts.length,
      }),
    ];
  }
  const symbols = { ...file.symbols };
  if (!comment && alerts.length === 0) delete symbols[symbol];
  else symbols[symbol] = { comment, alerts };
  return { symbols };
}

export async function writeHoldingNotes(file: HoldingNotesFile): Promise<void> {
  await writeJson(holdingNotesFile(), file);
}
