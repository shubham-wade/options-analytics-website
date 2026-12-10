import { describe, expect, it } from "vitest";
import { appUrl } from "@/lib/request-origin";

const local = "http://localhost:3000/api/kite/callback?request_token=abcdefghij&status=success";

describe("appUrl", () => {
  it("uses the forwarded public host when Amplify reports localhost", () => {
    const request = new Request(local, {
      headers: { "x-forwarded-host": "main.d111111111.amplifyapp.com", "x-forwarded-proto": "https" },
    });
    expect(appUrl(request, "/", { NODE_ENV: "test", KITE_REDIRECT_URL: "http://localhost:3000/api/kite/callback" }).href).toBe(
      "https://main.d111111111.amplifyapp.com/",
    );
  });

  it("uses the public Kite redirect origin when every host header is local", () => {
    const request = new Request(local, { headers: { host: "localhost:3000", "x-forwarded-host": "localhost:3000" } });
    expect(appUrl(request, "/?auth_error=login_failed", { NODE_ENV: "test", KITE_REDIRECT_URL: "https://desk.example.com/api/kite/callback" }).href).toBe(
      "https://desk.example.com/?auth_error=login_failed",
    );
  });

  it("uses WEB_ORIGIN when the API request is on its own port", () => {
    const request = new Request("http://127.0.0.1:4000/api/kite/login");
    expect(
      appUrl(request, "/", {
        NODE_ENV: "development",
        KITE_REDIRECT_URL: "http://localhost:3000/api/kite/callback",
        WEB_ORIGIN: "http://localhost:3000",
      }).href,
    ).toBe("http://localhost:3000/");
  });

  it("stays on the local request during local development", () => {
    const request = new Request(local);
    expect(appUrl(request, "/", { NODE_ENV: "development", KITE_REDIRECT_URL: "http://localhost:3000/api/kite/callback" }).href).toBe(
      "http://localhost:3000/",
    );
  });

  it("uses the deployed Amplify origin when production only sees localhost", () => {
    const request = new Request("https://localhost:3000/api/kite/callback?status=error");
    expect(appUrl(request, "/", { NODE_ENV: "production", KITE_REDIRECT_URL: "http://localhost:3000/api/kite/callback" }).href).toBe(
      "https://main.d1g7pcl41plpxb.amplifyapp.com/",
    );
  });

  it("keeps an explicit http forwarded protocol", () => {
    const request = new Request(local, {
      headers: { "x-forwarded-host": "desk.example.com", "x-forwarded-proto": "http" },
    });
    expect(appUrl(request, "/", { NODE_ENV: "test" }).protocol).toBe("http:");
  });

  it("ignores a forwarded host that is not a hostname", () => {
    const request = new Request(local, { headers: { "x-forwarded-host": "https://evil.example/@localhost" } });
    expect(appUrl(request, "/", { NODE_ENV: "test", KITE_REDIRECT_URL: "http://localhost:3000/api/kite/callback" }).href).toBe(
      "http://localhost:3000/",
    );
  });
});
