import { NextResponse } from "next/server";
import { requireKiteConfig } from "@/lib/config";
import { expiredResponse, kiteReader, respondKiteError } from "@/lib/kite/guard";
import { listNiftyOptions } from "@/lib/kite/lookup";
import { sharedInstrumentCache } from "@/lib/kite/portfolio";
import { marketSessionFromRequest, sessionFromRequest } from "@/lib/session/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = marketSessionFromRequest(request) ?? sessionFromRequest(request);
  if (!session) return expiredResponse();

  try {
    requireKiteConfig();
    const contracts = await listNiftyOptions(kiteReader(session), sharedInstrumentCache());
    return NextResponse.json({ contracts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return respondKiteError(error, request, session.id, "Kite contract list failed");
  }
}
