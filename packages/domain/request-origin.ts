const PUBLIC_HOST = /^[A-Za-z0-9.-]+(?::\d{1,5})?$/;

/** Amplify compute reports the request as localhost. This is the public site. */
const DEPLOYED_ORIGIN = "https://main.d1g7pcl41plpxb.amplifyapp.com";

function publicHost(value: string | null): string | null {
  const host = value?.split(",")[0]?.trim() ?? "";
  if (!PUBLIC_HOST.test(host)) return null;
  const name = host.replace(/:\d+$/, "").toLowerCase();
  if (name === "localhost" || name === "127.0.0.1" || name === "0.0.0.0") return null;
  return host;
}

function originFromHost(host: string, protoHeader: string | null): string {
  const proto = protoHeader?.split(",")[0]?.trim() === "http" ? "http" : "https";
  return `${proto}://${host}`;
}

/** Amplify's Next.js server sees the request URL as localhost. Redirects must use the public host. */
export function appUrl(request: Request, path: string, env: NodeJS.ProcessEnv = process.env): URL {
  const forwarded = publicHost(request.headers.get("x-forwarded-host"));
  if (forwarded) return new URL(path, originFromHost(forwarded, request.headers.get("x-forwarded-proto")));
  const host = publicHost(request.headers.get("host"));
  if (host) return new URL(path, originFromHost(host, request.headers.get("x-forwarded-proto")));

  const configured = env.KITE_REDIRECT_URL?.trim() ?? "";
  if (configured) {
    try {
      const registered = new URL(configured);
      if (publicHost(registered.host)) return new URL(path, registered.origin);
    } catch {
      // The incoming request URL is the remaining source.
    }
  }
  const webOrigin = env.WEB_ORIGIN?.trim() ?? "";
  if (webOrigin) {
    try {
      return new URL(path, new URL(webOrigin).origin);
    } catch {
      // A bad WEB_ORIGIN falls through to the request URL.
    }
  }
  if (env.NODE_ENV === "production") return new URL(path, DEPLOYED_ORIGIN);
  return new URL(path, request.url);
}
