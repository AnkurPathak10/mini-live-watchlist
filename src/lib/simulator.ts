import type { Tick } from "../types";
import { ALL_SYMBOLS, applyTick } from "./store";

type TickListener = (tick: Tick) => void;

interface Simulator {
  subscribe(listener: TickListener): () => void;
  freezeTicker(symbol: string, ms: number): void;
}

const globals = globalThis as typeof globalThis & { __simulator?: Simulator };

function roundPrice(price: number): number {
  return Math.round(price * 100) / 100;
}

function createAndStartSimulator(): Simulator {
  const listeners = new Set<TickListener>();
  const tickers = ALL_SYMBOLS.map((symbol) => {
    const tick: Tick = {
      symbol,
      price: roundPrice(100 + Math.random() * 4900),
      seq: 1,
      ts: Date.now(),
    };
    applyTick(tick);
    return { tick, frozenUntil: 0 };
  });

  function deliver(tick: Tick) {
    applyTick(tick);
    for (const listener of listeners) listener(tick);
  }

  function scheduleDelivery(tick: Tick) {
    const roll = Math.random();
    if (roll < 0.1) {
      deliver(tick);
      setTimeout(() => deliver(tick), Math.random() * 500);
    } else if (roll < 0.2) {
      setTimeout(() => deliver(tick), 1500 + Math.random() * 1500);
    } else {
      deliver(tick);
    }
  }

  setInterval(() => {
    const now = Date.now();
    const activeTickers = tickers.filter((ticker) => ticker.frozenUntil <= now);
    const ticker =
      activeTickers[Math.floor(Math.random() * activeTickers.length)];
    ticker.frozenUntil = now + 8000;
  }, 20000);

  setInterval(() => {
    const now = Date.now();
    for (const ticker of tickers) {
      if (ticker.frozenUntil > now) continue;

      const { symbol, price, seq } = ticker.tick;
      const change = Math.random() * 0.01 - 0.005;
      ticker.tick = {
        symbol,
        price: Math.max(0.01, roundPrice(price * (1 + change))),
        seq: seq + 1,
        ts: Date.now(),
      };
      scheduleDelivery(ticker.tick);
    }
  }, 1000);

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    freezeTicker(symbol, ms) {
      const ticker = tickers.find((ticker) => ticker.tick.symbol === symbol);
      if (ticker) ticker.frozenUntil = Date.now() + ms;
    },
  };
}

export function ensureSimulator(): Simulator {
  return (globals.__simulator ??= createAndStartSimulator());
}

export function subscribe(listener: TickListener): () => void {
  return ensureSimulator().subscribe(listener);
}

export function freezeTicker(symbol: string, ms = 8000): void {
  ensureSimulator().freezeTicker(symbol, ms);
}
