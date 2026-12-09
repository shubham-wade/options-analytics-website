import { NextResponse } from "next/server";
import { requireKiteConfig } from "@/lib/config";
import { expiredResponse, respondKiteError } from "@/lib/kite/guard";
import { loadEquityHoldings } from "@/lib/holdings/load";
import { sessionFromRequest } from "@/lib/session/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return expiredResponse();
  try {
    requireKiteConfig();
    return NextResponse.json(await loadEquityHoldings(session));
  } catch (error) {
    return respondKiteError(error, request, session.id, "Kite holdings failed");
  }
}
