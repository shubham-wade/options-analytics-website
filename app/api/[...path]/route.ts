import { dispatch } from "../../../apps/api/src/dispatch";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
]);

function separateApi(): string | null {
  if (process.env.USE_SEPARATE_API !== "1") return null;
  const origin = process.env.API_URL?.trim() ?? "";
  return origin ? origin.replace(/\/$/, "") : null;
}

async function proxy(request: Request, origin: string): Promise<Response> {
  const incoming = new URL(request.url);
  const target = new URL(`${incoming.pathname}${incoming.search}`, origin);
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP.has(key.toLowerCase())) headers.append(key, value);
  });
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-forwarded-proto", incoming.protocol.replace(":", ""));
  const method = request.method;
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
  try {
    const response = await fetch(target, { method, headers, body, redirect: "manual" });
    const out = new Headers();
    response.headers.forEach((value, key) => {
      if (HOP.has(key.toLowerCase()) || key.toLowerCase() === "set-cookie") return;
      out.append(key, value);
    });
    for (const cookie of response.headers.getSetCookie()) out.append("set-cookie", cookie);
    return new Response(response.body, { status: response.status, headers: out });
  } catch {
    return NextResponse.json({ error: "The API service is not running." }, { status: 502 });
  }
}

async function handle(request: Request): Promise<Response> {
  const origin = separateApi();
  if (origin) return proxy(request, origin);
  return dispatch(request);
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;
