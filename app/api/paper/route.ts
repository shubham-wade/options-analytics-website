import { NextResponse } from "next/server";
import { loadPaperDesk, paperBuy, paperSell } from "@/lib/paper/book";
import { paperHttpStatus, PaperError } from "@/lib/paper/lots";
import { stockHttpStatus, StockError } from "@/lib/stocks/book";
import { requireLogin } from "@/lib/session/require";

export const dynamic = "force-dynamic";

function errorStatus(error: PaperError | StockError): number {
  return error instanceof StockError ? stockHttpStatus(error) : paperHttpStatus(error);
}

export async function GET(request: Request) {
  const denied = requireLogin(request);
  if (denied) return denied;
  const desk = await loadPaperDesk();
  return NextResponse.json(desk);
}

export async function POST(request: Request) {
  const denied = requireLogin(request);
  if (denied) return denied;
  let body: { action?: string; symbol?: string; quantity?: number; price?: number | null; id?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Send a paper buy or sell." }, { status: 400 });
  }
  try {
    if (body.action === "buy") {
      const price = body.price == null ? null : Number(body.price);
      const desk = await paperBuy(body.symbol ?? "", Number(body.quantity), price);
      return NextResponse.json(desk);
    }
    if (body.action === "sell") {
      const desk = await paperSell(body.id ?? "");
      return NextResponse.json(desk);
    }
    return NextResponse.json({ error: "Send a paper buy or sell." }, { status: 400 });
  } catch (error) {
    if (error instanceof PaperError || error instanceof StockError) {
      return NextResponse.json({ error: error.message }, { status: errorStatus(error) });
    }
    throw error;
  }
}
