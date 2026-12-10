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

function apiOrigin(): string {
  return (process.env.API_URL ?? "http://127.0.0.1:4000").replace(/\/$/, "");
}

async function proxy(request: Request): Promise<Response> {
  const incoming = new URL(request.url);
  const target = new URL(`${incoming.pathname}${incoming.search}`, apiOrigin());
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

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
