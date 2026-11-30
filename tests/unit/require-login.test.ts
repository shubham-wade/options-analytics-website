import { afterEach, describe, expect, it } from "vitest";
import { requireLogin } from "@/lib/session/require";
import { adoptLogin, clearMemorySessions, createMemorySession, SESSION_COOKIE } from "@/lib/session/store";

describe("requireLogin", () => {
  afterEach(() => {
    clearMemorySessions();
  });

  it("refuses a request with no Zerodha cookie", async () => {
    const response = requireLogin(new Request("http://localhost/api/stocks"));
    expect(response?.status).toBe(401);
    expect(await response?.json()).toMatchObject({ code: "SESSION_EXPIRED" });
  });

  it("allows a request whose cookie opens a desk", () => {
    process.env.SESSION_SECRET = "test-secret";
    const now = new Date();
    const created = createMemorySession({
      accessToken: "token-a",
      userId: "AAAAAA",
      userName: "Alpha",
      userShortname: "Alpha",
      loginTime: now,
      now,
    });
    const opened = adoptLogin(null, created.session, now);
    if (!("cookieValue" in opened)) throw new Error("expected a desk");
    clearMemorySessions();
    const request = new Request("http://localhost/api/stocks", {
      headers: { cookie: `${SESSION_COOKIE}=${encodeURIComponent(opened.cookieValue)}` },
    });
    expect(requireLogin(request)).toBeNull();
  });
});
