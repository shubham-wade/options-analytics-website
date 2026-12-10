import { NextResponse } from "next/server";
import { expiredResponse } from "@/lib/kite/guard";
import { AlertInputError, parseAlertChange } from "@/lib/holdings/alerts";
import { applyHoldingNote, readHoldingNotes, writeHoldingNotes } from "@/lib/holdings/notes";
import { sessionFromRequest } from "@/lib/session/store";
import { istDateStamp, readStock, StockError, stockSymbol } from "@/lib/stocks/book";
import { parseComment } from "@/lib/stocks/parse";

export const dynamic = "force-dynamic";

function anchorPrice(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(number) && number > 0 ? number : null;
}

export async function PATCH(request: Request, context: { params: Promise<{ symbol: string }> }) {
  const session = sessionFromRequest(request);
  if (!session) return expiredResponse();
  const { symbol: rawSymbol } = await context.params;
  let symbol: string;
  try {
    symbol = stockSymbol(rawSymbol);
  } catch (error) {
    const message = error instanceof StockError ? error.message : "That symbol is not valid.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const patch: { comment?: string | null; alerts?: ReturnType<typeof parseAlertChange> } = {};
  let last: number | null = null;
  try {
    const body = (await request.json()) as { comment?: unknown; alerts?: unknown; anchorPrice?: unknown };
    const hasComment = Object.prototype.hasOwnProperty.call(body, "comment");
    const hasAlerts = Object.prototype.hasOwnProperty.call(body, "alerts");
    if (!hasComment && !hasAlerts) {
      return NextResponse.json({ error: "Send a note or an alert." }, { status: 400 });
    }
    if (hasComment) patch.comment = parseComment(body.comment);
    if (hasAlerts) patch.alerts = parseAlertChange(body.alerts);
    last = anchorPrice(body.anchorPrice);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Send a note or an alert.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const now = new Date();
    const file = await readStock(symbol);
    const snap = file?.snapshots[file.snapshots.length - 1] ?? null;
    const notes = applyHoldingNote(await readHoldingNotes(), symbol, patch, {
      last,
      date: istDateStamp(now),
      titles: (snap?.news ?? []).map((item) => item.title),
      nowIso: now.toISOString(),
    });
    await writeHoldingNotes(notes);
    const saved = notes.symbols[symbol] ?? { comment: null, alerts: [] };
    return NextResponse.json({ symbol, comment: saved.comment ?? "", alerts: saved.alerts });
  } catch (error) {
    if (error instanceof AlertInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    const message = error instanceof Error ? error.message : "The note could not be saved.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
