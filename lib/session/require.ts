import { NextResponse } from "next/server";
import { requestDesk } from "@/lib/session/store";

/** Pages and saved-desk routes stay closed until the browser cookie opens a Zerodha login. */
export function requireLogin(request: Request): NextResponse | null {
  if (requestDesk(request)) return null;
  return NextResponse.json(
    { error: "Connect Zerodha to open this desk.", code: "SESSION_EXPIRED" },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}
