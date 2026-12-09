import { NextResponse } from "next/server";
import { requireKiteConfig } from "@/lib/config";
import { expiredResponse, respondKiteError } from "@/lib/kite/guard";
import { AlertInputError, parseAlertChange } from "@/lib/holdings/alerts";
import { kiteEquityHoldings } from "@/lib/holdings/load";
import { applyHoldingNote, readHoldingNotes, writeHoldingNotes } from "@/lib/holdings/notes";
import { sessionFromRequest } from "@/lib/session/store";
import { istDateStamp, readStock, StockError, stockSymbol } from "@/lib/stocks/book";
import { parseComment } from "@/lib/stocks/parse";

export const dynamic = "force-dynamic";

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
  try {
    const body = (await request.json()) as { comment?: unknown; alerts?: unknown };
    const hasComment = Object.prototype.hasOwnProperty.call(body, "comment");
    const hasAlerts = Object.prototype.hasOwnProperty.call(body, "alerts");
    if (!hasComment && !hasAlerts) {
      return NextResponse.json({ error: "Send a note or an alert." }, { status: 400 });
    }
    if (hasComment) patch.comment = parseComment(body.comment);
    if (hasAlerts) patch.alerts = parseAlertChange(body.alerts);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Send a note or an alert.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    requireKiteConfig();
    const now = new Date();
    const holdings = await kiteEquityHoldings(session);
    const held = holdings.find((row) => row.symbol === symbol);
    if (!held) return NextResponse.json({ error: "This stock is not in the selected Zerodha holdings." }, { status: 404 });
    const last = held.lastPrice;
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
    return respondKiteError(error, request, session.id, "Kite holdings note failed");
  }
}
