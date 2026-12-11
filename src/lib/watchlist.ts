import type { SnapshotQuote, Tick } from "../types";

export const WATCHLIST = ["T01", "T02", "T03", "T04", "T05"];
export const STALE_AFTER_MS = 5000;

export interface RowState {
  symbol: string;
  price: number;
  seq: number;
  openPrice: number;
  lastUpdateAt: number;
}

export type WatchlistState = Record<string, RowState>;

export function applySnapshot(
  snapshot: SnapshotQuote[],
  now: number,
): WatchlistState {
  return Object.fromEntries(
    snapshot.map(({ symbol, price, seq, openPrice, ageMs }) => [
      symbol,
      { symbol, price, seq, openPrice, lastUpdateAt: now - ageMs },
    ]),
  );
}

export function applyTick(
  state: WatchlistState,
  tick: Tick,
  now: number,
): WatchlistState {
  if (!Object.hasOwn(state, tick.symbol)) return state;
  const current = state[tick.symbol];
  if (tick.seq <= current.seq) return state;

  return {
    ...state,
    [tick.symbol]: {
      ...current,
      price: tick.price,
      seq: tick.seq,
      lastUpdateAt: now,
    },
  };
}

export function isStale(row: RowState, now: number): boolean {
  return now - row.lastUpdateAt > STALE_AFTER_MS;
}

export function changePct(row: Pick<RowState, "price" | "openPrice">): number {
  return ((row.price - row.openPrice) / row.openPrice) * 100;
}
