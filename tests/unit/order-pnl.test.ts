import { describe, expect, it } from "vitest";
import { bookCompletedOrders, openBookKey, openPositionBooks, overnightCarry } from "@/lib/kite/order-pnl";
import { heldQuantityPnl } from "@/lib/pricing/pnl";
import type { PublicPendingOrder } from "@/lib/kite/orders";
import type { KiteNetPosition } from "@/lib/kite/types";

function order(overrides: Partial<PublicPendingOrder>): PublicPendingOrder {
  return {
    id: "1",
    symbol: "NIFTY26NOV26000CE",
    exchange: "NFO",
    side: "BUY",
    orderType: "MARKET",
    product: "NRML",
    status: "COMPLETE",
    quantity: 65,
    pendingQuantity: 0,
    filledQuantity: 65,
    price: null,
    triggerPrice: null,
    variety: "regular",
    placedAt: "2026-11-18T04:00:00.000Z",
    statusMessage: null,
    currentPrice: null,
    gap: null,
    averagePrice: 100,
    charges: 10,
    ...overrides,
  };
}

describe("completed order P&L", () => {
  it("books a later sell against the earlier buy and leaves the opening order blank", () => {
    const book = bookCompletedOrders([
      order({ id: "buy", side: "BUY", averagePrice: 100, charges: 20, placedAt: "2026-11-18T04:00:00.000Z" }),
      order({ id: "sell", side: "SELL", averagePrice: 120, charges: 15, placedAt: "2026-11-18T05:00:00.000Z" }),
    ]);
    expect(book.byId.get("buy")).toMatchObject({ booked: null, closedQuantity: 0, net: null });
    expect(book.byId.get("sell")).toMatchObject({ booked: 1300, closedQuantity: 65, net: 1285 });
    expect(book.booked).toBe(1300);
    expect(book.charges).toBe(35);
    expect(book.net).toBe(1265);
  });

  it("books a short that is covered later", () => {
    const book = bookCompletedOrders([
      order({ id: "sell", side: "SELL", averagePrice: 100, placedAt: "2026-11-18T04:00:00.000Z", charges: 10 }),
      order({ id: "buy", side: "BUY", averagePrice: 80, placedAt: "2026-11-18T05:00:00.000Z", charges: 10 }),
    ]);
    expect(book.byId.get("buy")?.booked).toBe(1300);
    expect(book.byId.get("sell")?.booked).toBeNull();
    expect(book.net).toBe(1280);
  });

  it("closes the oldest lot first and only the matched quantity", () => {
    const book = bookCompletedOrders([
      order({ id: "first", averagePrice: 100, placedAt: "2026-11-18T04:00:00.000Z" }),
      order({ id: "second", averagePrice: 120, placedAt: "2026-11-18T04:30:00.000Z" }),
      order({ id: "sell", side: "SELL", averagePrice: 110, quantity: 65, filledQuantity: 65, placedAt: "2026-11-18T05:00:00.000Z", charges: 5 }),
    ]);
    expect(book.byId.get("sell")).toMatchObject({ booked: 650, closedQuantity: 65, net: 645 });
    expect(book.byId.get("first")?.booked).toBeNull();
    expect(book.byId.get("second")?.booked).toBeNull();
  });

  it("books only the overnight quantity when a sell also opens a short", () => {
    const book = bookCompletedOrders(
      [order({ id: "sell", side: "SELL", quantity: 130, filledQuantity: 130, averagePrice: 110, charges: 12 })],
      [{ exchange: "NFO", symbol: "NIFTY26NOV26000CE", product: "NRML", quantity: 65, price: 100, multiplier: 1 }],
    );
    expect(book.byId.get("sell")).toMatchObject({ booked: 650, closedQuantity: 65, net: 638 });
  });

  it("prices an overnight short from the sell value that was not traded today", () => {
    const carry = overnightCarry({
      tradingsymbol: "NIFTY26NOV26000PE",
      exchange: "NFO",
      product: "NRML",
      overnight_quantity: -65,
      multiplier: 1,
      sell_value: 9750,
      day_sell_value: 0,
      buy_value: 5200,
      day_buy_value: 5200,
    } as KiteNetPosition);
    expect(carry).toMatchObject({ symbol: "NIFTY26NOV26000PE", quantity: -65, price: 150 });
    const book = bookCompletedOrders(
      [order({ id: "cover", symbol: "NIFTY26NOV26000PE", side: "BUY", averagePrice: 120, charges: 8 })],
      carry ? [carry] : [],
    );
    expect(book.byId.get("cover")?.booked).toBe(1950);
    expect(book.net).toBe(1942);
  });

  it("does not match a different contract or product", () => {
    const book = bookCompletedOrders([
      order({ id: "buy", side: "BUY", product: "NRML" }),
      order({ id: "sell", side: "SELL", product: "MIS", averagePrice: 140, placedAt: "2026-11-18T05:00:00.000Z" }),
    ]);
    expect(book.byId.get("sell")?.booked).toBeNull();
    expect(book.booked).toBe(0);
  });

  it("marks a reopened short from the new fills only", () => {
    const orders = [
      order({ id: "open", side: "SELL", symbol: "NIFTY26DEC27100CE", quantity: 260, filledQuantity: 260, averagePrice: 83, placedAt: "2026-11-27T04:00:12.000Z", charges: 65.04 }),
      order({ id: "close", side: "BUY", symbol: "NIFTY26DEC27100CE", quantity: 260, filledQuantity: 260, averagePrice: 64.4, placedAt: "2026-11-27T06:57:10.000Z", charges: 31.64 }),
      order({ id: "again", side: "SELL", symbol: "NIFTY26DEC27100CE", quantity: 390, filledQuantity: 390, averagePrice: 65, placedAt: "2026-11-27T06:58:50.000Z", charges: 72.28 }),
      order({ id: "add", side: "SELL", symbol: "NIFTY26DEC27100CE", quantity: 65, filledQuantity: 65, averagePrice: 59.3, placedAt: "2026-11-27T09:21:41.000Z", charges: 31 }),
    ];
    const book = openPositionBooks(orders).get(openBookKey("NFO", "NIFTY26DEC27100CE", "NRML"));
    expect(book?.quantity).toBe(-455);
    expect(heldQuantityPnl({ quantity: -455, multiplier: 1, averagePrice: book?.price ?? null, markPrice: 57.25 })).toBeCloseTo(3155.75, 2);
    expect(bookCompletedOrders(orders).byId.get("close")?.booked).toBe(4836);
    expect(bookCompletedOrders(orders).byId.get("again")?.booked).toBeNull();
  });

  it("keeps an overnight short at its carry price after a partial cover", () => {
    const carry = { exchange: "NFO", symbol: "NIFTY27JAN25500PE", product: "NRML", quantity: -910, price: 334.910714, multiplier: 1 };
    const book = openPositionBooks(
      [order({ id: "cover", side: "BUY", symbol: "NIFTY27JAN25500PE", quantity: 65, filledQuantity: 65, averagePrice: 404, placedAt: "2026-11-27T06:57:26.000Z" })],
      [carry],
    ).get(openBookKey("NFO", "NIFTY27JAN25500PE", "NRML"));
    expect(book?.quantity).toBe(-845);
    expect(book?.price).toBeCloseTo(334.910714, 6);
  });

  it("leaves an untouched overnight position on its carry price", () => {
    const book = openPositionBooks(
      [],
      [{ exchange: "NFO", symbol: "NIFTY26DEC26000CE", product: "NRML", quantity: -455, price: 193, multiplier: 1 }],
    ).get(openBookKey("NFO", "NIFTY26DEC26000CE", "NRML"));
    expect(book?.quantity).toBe(-455);
    expect(book?.price).toBe(193);
    expect(heldQuantityPnl({ quantity: -455, multiplier: 1, averagePrice: book?.price ?? null, markPrice: 290 })).toBe(-44135);
  });

  it("prices a flip from the new side only", () => {
    const book = openPositionBooks(
      [order({ id: "flip", side: "SELL", quantity: 150, filledQuantity: 150, averagePrice: 80, placedAt: "2026-11-27T05:00:00.000Z" })],
      [{ exchange: "NFO", symbol: "NIFTY26NOV26000CE", product: "NRML", quantity: 100, price: 50, multiplier: 1 }],
    ).get(openBookKey("NFO", "NIFTY26NOV26000CE", "NRML"));
    expect(book?.quantity).toBe(-50);
    expect(book?.price).toBe(80);
  });

  it("books a later buy against the filled quantity of a cancelled sell", () => {
    const orders = [
      order({ id: "cover-old", side: "BUY", symbol: "NIFTY27JAN25500PE", quantity: 845, filledQuantity: 845, averagePrice: 313.6, placedAt: "2026-11-30T07:10:38.000Z" }),
      order({ id: "partial", side: "SELL", symbol: "NIFTY27JAN25500PE", status: "CANCELLED", quantity: 780, filledQuantity: 650, averagePrice: 312.92, placedAt: "2026-11-30T07:14:59.000Z" }),
      order({ id: "cover", side: "BUY", symbol: "NIFTY27JAN25500PE", quantity: 650, filledQuantity: 650, averagePrice: 295, placedAt: "2026-11-30T07:50:14.000Z" }),
      order({ id: "reopen", side: "SELL", symbol: "NIFTY27JAN25500PE", quantity: 780, filledQuantity: 780, averagePrice: 295.6125, placedAt: "2026-11-30T07:54:31.000Z" }),
      order({ id: "add", side: "SELL", symbol: "NIFTY27JAN25500PE", quantity: 65, filledQuantity: 65, averagePrice: 297, placedAt: "2026-11-30T07:54:50.000Z" }),
    ];
    const carry = [{ exchange: "NFO", symbol: "NIFTY27JAN25500PE", product: "NRML", quantity: -845, price: 334.942308, multiplier: 1 }];
    const booked = bookCompletedOrders(orders, carry);
    expect(booked.byId.get("cover")?.booked).toBe(11648);
    expect(booked.byId.get("partial")?.booked).toBeNull();
    const open = openPositionBooks(orders, carry).get(openBookKey("NFO", "NIFTY27JAN25500PE", "NRML"));
    expect(open?.quantity).toBe(-845);
    expect(open?.price).toBeCloseTo(295.719230769, 4);
    expect(heldQuantityPnl({ quantity: -845, multiplier: 1, averagePrice: open?.price ?? null, markPrice: 278.7 })).toBeCloseTo(14381.25, 2);
  });

  it("waits for charges before publishing a net total", () => {
    const book = bookCompletedOrders([
      order({ id: "buy", charges: null }),
      order({ id: "sell", side: "SELL", averagePrice: 110, charges: 10, placedAt: "2026-11-18T05:00:00.000Z" }),
    ]);
    expect(book.byId.get("sell")?.booked).toBe(650);
    expect(book.byId.get("sell")?.net).toBe(640);
    expect(book.chargesComplete).toBe(false);
    expect(book.net).toBeNull();
  });
});
