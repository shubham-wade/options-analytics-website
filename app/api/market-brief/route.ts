import { NextResponse } from "next/server";
import { marketBriefFrom } from "@/lib/report/brief";
import { latestReportDate } from "@/lib/report/sessions";
import type { MarketReport } from "@/lib/report/types";
import { listJsonFiles, readJsonSoft } from "@/lib/storage/json-file";
import { reportFile, reportsDir } from "@/lib/storage/paths";
import { requireLogin } from "@/lib/session/require";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = requireLogin(request);
  if (denied) return denied;
  const report = await newestReport(latestReportDate(new Date()));
  const brief = report ? marketBriefFrom(report) : null;
  return NextResponse.json({ brief }, { headers: { "Cache-Control": "no-store" } });
}

async function newestReport(latest: string): Promise<MarketReport | null> {
  let names: string[] = [];
  try {
    names = await listJsonFiles(reportsDir());
  } catch {
    return null;
  }
  const dates = names
    .map((name) => name.match(/^(\d{4}-\d{2}-\d{2})\.json$/)?.[1])
    .filter((date): date is string => Boolean(date && date <= latest))
    .sort()
    .reverse();
  const chosen = dates.find((date) => date === latest) ?? dates[0];
  if (!chosen) return null;
  return readJsonSoft<MarketReport>(reportFile(chosen));
}
