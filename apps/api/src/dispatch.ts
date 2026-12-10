import * as flows from "./routes/flows/route";
import * as holdings from "./routes/holdings/route";
import * as holdingSymbol from "./routes/holdings/[symbol]/route";
import * as kiteActive from "./routes/kite/active/route";
import * as kiteCallback from "./routes/kite/callback/route";
import * as kiteContracts from "./routes/kite/contracts/route";
import * as kiteGift from "./routes/kite/gift/route";
import * as kiteLogin from "./routes/kite/login/route";
import * as kiteLogout from "./routes/kite/logout/route";
import * as kiteLookup from "./routes/kite/lookup/route";
import * as kiteOrders from "./routes/kite/orders/route";
import * as kitePositions from "./routes/kite/positions/route";
import * as kiteScenario from "./routes/kite/scenario/route";
import * as kiteStatus from "./routes/kite/status/route";
import * as marketBrief from "./routes/market-brief/route";
import * as paper from "./routes/paper/route";
import * as pnl from "./routes/pnl/route";
import * as report from "./routes/report/route";
import * as reportSync from "./routes/report/sync/route";
import * as stocks from "./routes/stocks/route";
import * as stockSymbol from "./routes/stocks/[symbol]/route";

type RouteHandler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response> | Response;

function asRoute(handler: unknown): RouteHandler {
  return handler as RouteHandler;
}

interface Route {
  method: string;
  path: string;
  handler: RouteHandler;
}

const routes: Route[] = [
  { method: "GET", path: "/api/pnl", handler: asRoute(pnl.GET) },
  { method: "GET", path: "/api/market-brief", handler: asRoute(marketBrief.GET) },
  { method: "GET", path: "/api/holdings", handler: asRoute(holdings.GET) },
  { method: "PATCH", path: "/api/holdings/:symbol", handler: asRoute(holdingSymbol.PATCH) },
  { method: "GET", path: "/api/stocks", handler: asRoute(stocks.GET) },
  { method: "POST", path: "/api/stocks", handler: asRoute(stocks.POST) },
  { method: "GET", path: "/api/stocks/:symbol", handler: asRoute(stockSymbol.GET) },
  { method: "POST", path: "/api/stocks/:symbol", handler: asRoute(stockSymbol.POST) },
  { method: "PATCH", path: "/api/stocks/:symbol", handler: asRoute(stockSymbol.PATCH) },
  { method: "DELETE", path: "/api/stocks/:symbol", handler: asRoute(stockSymbol.DELETE) },
  { method: "GET", path: "/api/paper", handler: asRoute(paper.GET) },
  { method: "POST", path: "/api/paper", handler: asRoute(paper.POST) },
  { method: "GET", path: "/api/report/sync", handler: asRoute(reportSync.GET) },
  { method: "GET", path: "/api/report", handler: asRoute(report.GET) },
  { method: "GET", path: "/api/flows", handler: asRoute(flows.GET) },
  { method: "GET", path: "/api/kite/login", handler: asRoute(kiteLogin.GET) },
  { method: "GET", path: "/api/kite/callback", handler: asRoute(kiteCallback.GET) },
  { method: "GET", path: "/api/kite/status", handler: asRoute(kiteStatus.GET) },
  { method: "POST", path: "/api/kite/active", handler: asRoute(kiteActive.POST) },
  { method: "POST", path: "/api/kite/logout", handler: asRoute(kiteLogout.POST) },
  { method: "GET", path: "/api/kite/positions", handler: asRoute(kitePositions.GET) },
  { method: "GET", path: "/api/kite/orders", handler: asRoute(kiteOrders.GET) },
  { method: "POST", path: "/api/kite/orders", handler: asRoute(kiteOrders.POST) },
  { method: "POST", path: "/api/kite/scenario", handler: asRoute(kiteScenario.POST) },
  { method: "POST", path: "/api/kite/lookup", handler: asRoute(kiteLookup.POST) },
  { method: "GET", path: "/api/kite/gift", handler: asRoute(kiteGift.GET) },
  { method: "GET", path: "/api/kite/contracts", handler: asRoute(kiteContracts.GET) },
];

function matchPath(pathname: string, pattern: string): Record<string, string> | null {
  const actual = pathname.split("/").filter(Boolean);
  const expected = pattern.split("/").filter(Boolean);
  if (actual.length !== expected.length) return null;
  const params: Record<string, string> = {};
  for (let index = 0; index < expected.length; index += 1) {
    const part = expected[index] ?? "";
    const value = actual[index] ?? "";
    if (part.startsWith(":")) params[part.slice(1)] = decodeURIComponent(value);
    else if (part !== value) return null;
  }
  return params;
}

/** Run a route inside this process. The Next.js app and the standalone API server both call this. */
export async function dispatch(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const method = request.method;
  const found = routes.find((route) => route.method === method && matchPath(url.pathname, route.path));
  if (!found) {
    const known = routes.some((route) => matchPath(url.pathname, route.path));
    return Response.json({ error: known ? "That method is not supported." : "Not found." }, { status: known ? 405 : 404 });
  }
  const params = matchPath(url.pathname, found.path) ?? {};
  return found.handler(request, { params: Promise.resolve(params) });
}
