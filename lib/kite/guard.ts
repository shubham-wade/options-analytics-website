import "server-only";
import { NextResponse } from "next/server";
import { ConfigError, kiteApiKey, requireKiteConfig } from "@/lib/config";
import { asReader, createReadClient } from "@/lib/kite/client";
import { mapKiteError } from "@/lib/kite/errors";
import { loadPortfolio, sharedInstrumentCache, toPublicPortfolio, type KiteReader, type PortfolioSnapshot } from "@/lib/kite/portfolio";
import { forgetSnapshot, recentSnapshot, rememberSnapshot } from "@/lib/kite/snapshot-cache";
import { SESSION_COOKIE, destroyMemorySession, marketSessionFromRequest, requestDesk, sessionFromRequest, type StoredSession } from "@/lib/session/store";

export { toPublicPortfolio };

export function expiredResponse(clearCookie = true) {
  const response = NextResponse.json(
    {
      error: "Zerodha is not connected, or the server session was lost. Connect again.",
      code: "SESSION_EXPIRED",
    },
    { status: 401 },
  );
  if (clearCookie) {
    response.cookies.set(SESSION_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}

export async function portfolioForRequest(
  request: Request,
  includeFlat: boolean,
): Promise<{ session: StoredSession; snapshot: PortfolioSnapshot } | { response: NextResponse }> {
  const session = sessionFromRequest(request);
  if (!session) return { response: expiredResponse() };
  const cached = recentSnapshot(session.id, includeFlat);
  if (cached) return { session, snapshot: cached };
  try {
    requireKiteConfig();
    const market = marketSessionFromRequest(request) ?? session;
    const positions = kiteReader(session);
    const separateQuotes = market.id !== session.id;
    const quotes = separateQuotes ? kiteReader(market) : positions;
    let snapshot: PortfolioSnapshot;
    try {
      snapshot = await loadPortfolio(positions, {
        includeFlat,
        cache: sharedInstrumentCache(),
        market: quotes,
      });
    } catch (error) {
      if (!separateQuotes || mapKiteError(error).code !== "SESSION_EXPIRED") throw error;
      destroyMemorySession(market.id);
      forgetSnapshot(market.id);
      snapshot = await loadPortfolio(positions, { includeFlat, cache: sharedInstrumentCache() });
    }
    rememberSnapshot(session.id, includeFlat, snapshot);
    return { session, snapshot };
  } catch (error) {
    return { response: respondKiteError(error, request, session.id, "Kite read failed") };
  }
}

export function kiteReader(session: { apiKey?: string; accessToken: string }): KiteReader {
  return asReader(createReadClient(kiteApiKey(session), session.accessToken));
}

/** One response for a missing Kite config, an expired token, or any other Kite failure. */
export function respondKiteError(
  error: unknown,
  request: Request,
  sessionId: string,
  label: string,
  failure?: { httpStatus: number; message: string },
): NextResponse {
  if (error instanceof ConfigError) {
    return NextResponse.json(
      { error: "Zerodha credentials are not configured.", code: "BAD_REQUEST" },
      { status: 500 },
    );
  }
  const mapped = mapKiteError(error);
  console.error(failure ? `${label}: ${mapped.code}: ${failure.message}` : `${label}: ${mapped.code}`);
  if (mapped.code === "SESSION_EXPIRED") {
    destroyMemorySession(sessionId);
    forgetSnapshot(sessionId);
    return expiredResponse(!requestDesk(request));
  }
  return NextResponse.json(
    { error: failure?.message ?? mapped.publicMessage, code: mapped.code },
    { status: failure?.httpStatus ?? mapped.httpStatus },
  );
}

/**
 * Quotes use the market login, then the selected login when that market token has expired.
 * The returned response is ready to send.
 */
export async function withMarketQuote<T>(
  request: Request,
  label: string,
  run: (reader: KiteReader) => Promise<T>,
): Promise<{ value: T } | { response: NextResponse }> {
  const market = marketSessionFromRequest(request);
  const active = sessionFromRequest(request);
  const session = market ?? active;
  if (!session) return { response: expiredResponse() };
  let quoting = session;
  try {
    requireKiteConfig();
    try {
      return { value: await run(kiteReader(quoting)) };
    } catch (error) {
      if (!market || !active || market.id === active.id || mapKiteError(error).code !== "SESSION_EXPIRED") throw error;
      destroyMemorySession(market.id);
      forgetSnapshot(market.id);
      quoting = active;
      return { value: await run(kiteReader(quoting)) };
    }
  } catch (error) {
    return { response: respondKiteError(error, request, quoting.id, label) };
  }
}

