import { NextResponse } from "next/server";
import { withMarketQuote } from "@/lib/kite/guard";
import { lookupContracts } from "@/lib/kite/lookup";
import { sharedInstrumentCache } from "@/lib/kite/portfolio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let symbols: string[] = [];
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || !Array.isArray((body as { symbols?: unknown }).symbols)) {
      return NextResponse.json({ error: "symbols must be an array.", code: "BAD_REQUEST" }, { status: 400 });
    }
    const raw = (body as { symbols: unknown[] }).symbols;
    if (raw.length > 40 || raw.some((symbol) => typeof symbol !== "string" || symbol.length > 40)) {
      return NextResponse.json({ error: "Send at most 40 contract symbols.", code: "BAD_REQUEST" }, { status: 400 });
    }
    symbols = raw as string[];
  } catch {
    return NextResponse.json({ error: "Request could not be read.", code: "BAD_REQUEST" }, { status: 400 });
  }

  const result = await withMarketQuote(request, "Kite lookup failed", (reader) =>
    lookupContracts(reader, symbols, sharedInstrumentCache()),
  );
  if ("response" in result) return result.response;
  return NextResponse.json(result.value, { headers: { "Cache-Control": "no-store" } });
}
