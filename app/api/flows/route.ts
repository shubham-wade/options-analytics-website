import { NextResponse } from "next/server";
import { refreshFlowBook } from "@/lib/flows/book";
import { requireLogin } from "@/lib/session/require";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = requireLogin(request);
  if (denied) return denied;
  const snapshot = await refreshFlowBook();
  return NextResponse.json(snapshot, { headers: { "Cache-Control": "no-store" } });
}
