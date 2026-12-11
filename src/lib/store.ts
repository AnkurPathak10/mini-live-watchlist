import type { Quote, Tick } from "../types";

export const ALL_SYMBOLS = Array.from(
  { length: 20 },
  (_, index) => `T${String(index + 1).padStart(2, "0")}`,
);

const globals = globalThis as typeof globalThis & {
  __quoteStore?: Map<string, Quote>;
};
const quotes = (globals.__quoteStore ??= new Map());

export function applyTick(tick: Tick): boolean {
  const current = quotes.get(tick.symbol);
  if (current && tick.seq <= current.seq) return false;

  quotes.set(tick.symbol, {
    ...tick,
    openPrice: current?.openPrice ?? tick.price,
    lastUpdateAt: Date.now(),
  });
  return true;
}

export function getQuote(symbol: string): Quote | undefined {
  return quotes.get(symbol);
}

export function getQuotes(symbols: string[]): Quote[] {
  const result: Quote[] = [];
  for (const symbol of symbols) {
    const quote = getQuote(symbol);
    if (quote) result.push(quote);
  }
  return result;
}

export function getQuoteTicks(symbols: string[]): Tick[] {
  return getQuotes(symbols).map(({ symbol, price, seq, ts }) => ({
    symbol,
    price,
    seq,
    ts,
  }));
}
