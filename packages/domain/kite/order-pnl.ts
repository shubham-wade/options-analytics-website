import { isExecutedFill, type PublicPendingOrder } from "@/lib/kite/orders";
import type { KiteNetPosition } from "@/lib/kite/types";

/** A position carried from the previous session, used as the first lot when today's fills close it. */
export interface PositionCarry {
  exchange: string;
  symbol: string;
  product: string;
  /** Signed quantity. Positive is a long carried in. */
  quantity: number;
  /** Premium of that overnight quantity. */
  price: number;
  multiplier: number;
}

export interface OrderPnl {
  /** Premium difference on the quantity this order closed. Null when the fill only opened a position. */
  booked: number | null;
  closedQuantity: number;
  /** Booked minus this order's charges. Null until both figures are known. */
  net: number | null;
}

export interface OrderPnlBook {
  byId: Map<string, OrderPnl>;
  count: number;
  booked: number;
  charges: number | null;
  chargesComplete: boolean;
  /** Booked premium minus every charge on today's completed orders, including orders that only opened. */
  net: number | null;
}

interface Lot {
  side: "BUY" | "SELL";
  quantity: number;
  price: number;
}

/** The quantity still open after today's fills, at the price of those lots. */
export interface OpenPositionBook {
  /** Signed quantity. Positive is long. */
  quantity: number;
  /** Premium of that open quantity. Zero when nothing is open. */
  price: number;
  multiplier: number;
}

interface FillWalk {
  byId: Map<string, OrderPnl>;
  lots: Map<string, Lot[]>;
  multiplier: Map<string, number>;
  /** A fill on this contract could not be priced, so the open lots are not usable. */
  broken: Set<string>;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function groupKey(exchange: string, symbol: string, product: string): string {
  return `${exchange}|${symbol}|${product}`;
}

/**
 * Overnight premium from Kite's position values.
 * A long carried in is buy value minus today's buy value. A short carried in is sell value minus today's sell value.
 */
export function overnightCarry(position: KiteNetPosition): PositionCarry | null {
  const quantity = position.overnight_quantity;
  if (!Number.isFinite(quantity) || quantity === 0) return null;
  const multiplier = Number.isFinite(position.multiplier) && position.multiplier > 0 ? position.multiplier : 1;
  const value = quantity > 0 ? position.buy_value - position.day_buy_value : position.sell_value - position.day_sell_value;
  if (!Number.isFinite(value) || value <= 0) return null;
  const price = value / (Math.abs(quantity) * multiplier);
  if (!Number.isFinite(price) || price <= 0) return null;
  if (!position.exchange || !position.tradingsymbol || !position.product) return null;
  return {
    exchange: position.exchange,
    symbol: position.tradingsymbol,
    product: position.product,
    quantity,
    price,
    multiplier,
  };
}

function filledQuantity(order: PublicPendingOrder): number {
  return order.filledQuantity > 0 ? order.filledQuantity : order.quantity;
}

function sameQuantity(left: number, right: number): boolean {
  return Math.abs(left - right) < 1e-6;
}

export function openBookKey(exchange: string, symbol: string, product: string): string {
  return groupKey(exchange, symbol, product);
}

/** True when this open book is the position's current quantity. */
export function openBookMatches(book: OpenPositionBook | null | undefined, quantity: number): book is OpenPositionBook {
  return book != null && sameQuantity(book.quantity, quantity) && (quantity === 0 || book.price > 0);
}

function walkFills(orders: PublicPendingOrder[], carries: PositionCarry[]): FillWalk {
  const lots = new Map<string, Lot[]>();
  const multiplier = new Map<string, number>();
  const broken = new Set<string>();

  for (const carry of carries) {
    if (!Number.isFinite(carry.quantity) || carry.quantity === 0 || !(carry.price > 0)) continue;
    const key = groupKey(carry.exchange, carry.symbol, carry.product);
    const book = lots.get(key) ?? [];
    book.push({
      side: carry.quantity > 0 ? "BUY" : "SELL",
      quantity: Math.abs(carry.quantity),
      price: carry.price,
    });
    lots.set(key, book);
    multiplier.set(key, carry.multiplier > 0 ? carry.multiplier : 1);
  }

  const chronological = orders
    .filter(isExecutedFill)
    .sort((left, right) => (left.placedAt ?? "").localeCompare(right.placedAt ?? "") || left.id.localeCompare(right.id));
  const byId = new Map<string, OrderPnl>();

  for (const order of chronological) {
    const key = groupKey(order.exchange, order.symbol, order.product);
    const scale = multiplier.get(key) ?? 1;
    const quantity = filledQuantity(order);
    const price = order.averagePrice;
    const side = order.side === "BUY" || order.side === "SELL" ? order.side : null;
    if (!side || price == null || !(price > 0) || !Number.isFinite(quantity) || quantity <= 0) {
      broken.add(key);
      byId.set(order.id, { booked: null, closedQuantity: 0, net: null });
      continue;
    }

    const open = lots.get(key) ?? [];
    let remaining = quantity;
    let booked = 0;
    let closed = 0;
    const opposite = side === "BUY" ? "SELL" : "BUY";
    for (const lot of open) {
      if (remaining <= 0) break;
      if (lot.side !== opposite || lot.quantity <= 0) continue;
      const matched = Math.min(remaining, lot.quantity);
      booked += side === "SELL" ? matched * scale * (price - lot.price) : matched * scale * (lot.price - price);
      closed += matched;
      lot.quantity -= matched;
      remaining -= matched;
    }
    const stillOpen = open.filter((lot) => lot.quantity > 0);
    if (remaining > 0) stillOpen.push({ side, quantity: remaining, price });
    lots.set(key, stillOpen);

    const bookedValue = closed > 0 ? round2(booked) : null;
    const net = bookedValue != null && order.charges != null ? round2(bookedValue - order.charges) : null;
    byId.set(order.id, { booked: bookedValue, closedQuantity: closed, net });
  }

  return { byId, lots, multiplier, broken };
}

/**
 * Lots still open after matching completed fills. Oldest fills close first.
 * A contract that was closed and opened again keeps only the new fills.
 * Null means a fill could not be priced, so the open price is unknown.
 */
export function openPositionBooks(orders: PublicPendingOrder[], carries: PositionCarry[] = []): Map<string, OpenPositionBook | null> {
  const { lots, multiplier, broken } = walkFills(orders, carries);
  const books = new Map<string, OpenPositionBook | null>();
  for (const key of new Set([...lots.keys(), ...broken])) {
    const scale = multiplier.get(key) ?? 1;
    if (broken.has(key)) {
      books.set(key, null);
      continue;
    }
    const open = (lots.get(key) ?? []).filter((lot) => lot.quantity > 0);
    if (open.length === 0) {
      books.set(key, { quantity: 0, price: 0, multiplier: scale });
      continue;
    }
    const side = open[0]?.side;
    if (!side || open.some((lot) => lot.side !== side)) {
      books.set(key, null);
      continue;
    }
    const quantity = open.reduce((sum, lot) => sum + lot.quantity, 0);
    const value = open.reduce((sum, lot) => sum + lot.quantity * lot.price, 0);
    books.set(key, {
      quantity: side === "BUY" ? quantity : -quantity,
      price: quantity > 0 ? value / quantity : 0,
      multiplier: scale,
    });
  }
  return books;
}

/** Matches each completed fill against earlier lots of the same contract and product. Oldest fills close first. */
export function bookCompletedOrders(orders: PublicPendingOrder[], carries: PositionCarry[] = []): OrderPnlBook {
  const { byId } = walkFills(orders, carries);
  const completed = orders.filter(isExecutedFill);
  const booked = round2([...byId.values()].reduce((sum, row) => sum + (row.booked ?? 0), 0));
  const knownCharges = completed.filter((order) => order.charges != null);
  const chargesComplete = completed.length === 0 || knownCharges.length === completed.length;
  const charges =
    knownCharges.length === 0 ? (completed.length === 0 ? 0 : null) : round2(knownCharges.reduce((sum, order) => sum + (order.charges ?? 0), 0));
  return {
    byId,
    count: completed.length,
    booked,
    charges,
    chargesComplete,
    net: charges != null && chargesComplete ? round2(booked - charges) : null,
  };
}
