import "server-only";
import { kiteApiKey } from "@/lib/config";
import { createReadClient } from "@/lib/kite/client";
import { selectEquityHoldings, type EquityHolding, type KiteHoldingInput } from "@/lib/kite/equity-holdings";
import { contextFromStock, holdingRow, sortHoldings, type HoldingRow } from "@/lib/holdings/view";
import { readHoldingNotes, type HoldingNotesFile } from "@/lib/holdings/notes";
import type { StoredSession } from "@/lib/session/store";
import { istDateStamp, readStock } from "@/lib/stocks/book";

export interface HoldingsAccount {
  userId: string;
  userName: string;
  number: 1 | 2;
}

export interface HoldingsDeskData {
  today: string;
  account: HoldingsAccount;
  rows: HoldingRow[];
}

export async function kiteEquityHoldings(session: StoredSession): Promise<EquityHolding[]> {
  const client = createReadClient(kiteApiKey(session), session.accessToken);
  const raw = (await client.getHoldings()) as KiteHoldingInput[];
  return selectEquityHoldings(Array.isArray(raw) ? raw : []);
}

export function joinEquityHoldings(
  holdings: EquityHolding[],
  notes: HoldingNotesFile,
  contexts: Map<string, ReturnType<typeof contextFromStock>>,
  today: string,
): HoldingRow[] {
  return sortHoldings(
    holdings.map((holding) => holdingRow(holding, notes.symbols[holding.symbol] ?? null, contexts.get(holding.symbol) ?? null, today)),
  );
}

export async function loadEquityHoldings(session: StoredSession, now = new Date()): Promise<HoldingsDeskData> {
  const today = istDateStamp(now);
  const [holdings, notes] = await Promise.all([kiteEquityHoldings(session), readHoldingNotes()]);
  const contexts = new Map<string, ReturnType<typeof contextFromStock>>();
  await Promise.all(
    holdings.map(async (holding) => {
      const file = await readStock(holding.symbol);
      contexts.set(holding.symbol, contextFromStock(file));
    }),
  );
  return {
    today,
    account: { userId: session.userId, userName: session.userName, number: session.slot },
    rows: joinEquityHoldings(holdings, notes, contexts, today),
  };
}
