import { NextResponse } from "next/server";
import { marketBriefFrom } from "@/lib/report/brief";
import { latestReportDate } from "@/lib/report/sessions";
import type { MarketReport } from "@/lib/report/types";
import { listReportDates, readReportDoc } from "@/lib/storage/documents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const report = await newestReport(latestReportDate(new Date()));
    const brief = report ? marketBriefFrom(report) : null;
    return NextResponse.json({ brief }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The market brief could not be loaded.";
    return NextResponse.json({ brief: null, error: message }, { status: 500 });
  }
}

async function newestReport(latest: string): Promise<MarketReport | null> {
  const dates = (await listReportDates()).filter((date) => date <= latest).sort().reverse();
  const chosen = dates.find((date) => date === latest) ?? dates[0];
  if (!chosen) return null;
  return readReportDoc(chosen);
}
