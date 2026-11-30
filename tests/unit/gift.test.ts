import { describe, expect, it } from "vitest";
import { readGiftNifty } from "@/lib/kite/gift";
import { isGiftNiftySession, istWallTimeToUtc } from "@/lib/time";

describe("GIFT NIFTY session", () => {
  it("is open through the day session, the break, and the night session", () => {
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 26, 6, 30))).toBe(true);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 26, 6, 29))).toBe(false);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 26, 15, 39))).toBe(true);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 26, 15, 40))).toBe(false);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 26, 16, 34))).toBe(false);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 26, 16, 35))).toBe(true);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 26, 22, 15))).toBe(true);
  });

  it("carries Friday night into Saturday morning and stays shut on Sunday", () => {
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 28, 2, 44))).toBe(true);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 28, 2, 45))).toBe(false);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 28, 6, 30))).toBe(false);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 29, 22, 0))).toBe(false);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 30, 2, 30))).toBe(false);
    expect(isGiftNiftySession(istWallTimeToUtc(2026, 10, 30, 6, 30))).toBe(true);
  });
});

describe("GIFT NIFTY quote", () => {
  it("uses the last price and marks the evening session online", async () => {
    const now = istWallTimeToUtc(2026, 10, 26, 22, 15, 0);
    const reading = await readGiftNifty(
      {
        getQuote: async () => ({
          "NSEIX:GIFT NIFTY": {
            last_price: 26110,
            ohlc: { close: 25980 },
            depth: { buy: [{ price: 1, quantity: 1, orders: 1 }], sell: [{ price: 3, quantity: 1, orders: 1 }] },
          },
          "NSE:NIFTY 50": {
            last_price: 26000,
            depth: { buy: [{ price: 25990, quantity: 1, orders: 1 }], sell: [{ price: 25992, quantity: 1, orders: 1 }] },
          },
        }),
      },
      now,
    );
    expect(reading.price).toBe(26110);
    expect(reading.change).toBe(130);
    expect(reading.nifty).toBe(26000);
    expect(reading.premium).toBe(110);
    expect(reading.online).toBe(true);
    expect(reading.fetchedAt).toBe(now.toISOString());
  });

  it("stays offline in the afternoon break even when a last price is present", async () => {
    const reading = await readGiftNifty(
      { getQuote: async () => ({ "NSEIX:GIFT NIFTY": { last_price: 26110 } }) },
      istWallTimeToUtc(2026, 10, 26, 15, 50, 0),
    );
    expect(reading.price).toBe(26110);
    expect(reading.premium).toBeNull();
    expect(reading.online).toBe(false);
  });
});
