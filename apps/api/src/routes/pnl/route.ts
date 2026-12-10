import { NextResponse } from "next/server";
import { listPnlDays } from "@/lib/storage/documents";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const days = await listPnlDays();
    const daily: Record<string, number> = {};
    const accounts: Record<string, { NW0560: number; SG3752: number }> = {};
    const adjustments: Record<string, number> = {};
    const notes: Record<string, string> = {};
    for (const day of days) {
      daily[day.date] = day.pnl;
      if (day.accounts) accounts[day.date] = day.accounts;
      if (day.capitalAdjustment != null) adjustments[day.date] = day.capitalAdjustment;
      if (day.capitalNote) notes[day.date] = day.capitalNote;
    }
    return NextResponse.json({ daily, accounts, adjustments, notes }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "P&L could not be loaded.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
