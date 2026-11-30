import { NextResponse } from "next/server";
import { readGiftNifty } from "@/lib/kite/gift";
import { withMarketQuote } from "@/lib/kite/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const result = await withMarketQuote(request, "GIFT NIFTY quote failed", (reader) => readGiftNifty(reader));
  if ("response" in result) return result.response;
  return NextResponse.json(result.value, { headers: { "Cache-Control": "no-store" } });
}
