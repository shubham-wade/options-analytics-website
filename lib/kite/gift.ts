import { GIFT_NIFTY_KEY, NIFTY_SPOT_KEY, type KiteReader } from "@/lib/kite/portfolio";
import { indexLevel } from "@/lib/kite/quotes";
import { isGiftNiftySession } from "@/lib/time";

export interface GiftNiftyReading {
  price: number | null;
  change: number | null;
  /** NIFTY 50 last price from the same fetch. */
  nifty: number | null;
  /** GIFT last price minus the NIFTY 50 last price. */
  premium: number | null;
  fetchedAt: string;
  /** True when the GIFT session is open and this fetch returned a last price. */
  online: boolean;
}

export async function readGiftNifty(reader: Pick<KiteReader, "getQuote">, now = new Date()): Promise<GiftNiftyReading> {
  const quotes = await reader.getQuote([GIFT_NIFTY_KEY, NIFTY_SPOT_KEY]);
  const level = indexLevel(quotes[GIFT_NIFTY_KEY], now);
  const nifty = indexLevel(quotes[NIFTY_SPOT_KEY], now);
  const premium = level.price !== null && nifty.price !== null ? level.price - nifty.price : null;
  return {
    price: level.price,
    change: level.change,
    nifty: nifty.price,
    premium,
    fetchedAt: now.toISOString(),
    online: isGiftNiftySession(now) && level.price !== null,
  };
}
