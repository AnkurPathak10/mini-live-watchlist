import type { SummaryFacts } from "../types";
import { formatChange, formatPrice } from "./format";
import { getQuotes } from "./store";
import { changePct, isStale, STALE_AFTER_MS } from "./watchlist";

export type { SummaryFacts } from "../types";

export function buildFacts(symbols: string[], now: number): SummaryFacts {
  const quotes = getQuotes(symbols);
  let moverIndex = 0;
  let largestMove = 0;
  const rows = quotes.map((quote, index) => {
    const change = changePct(quote);
    const move = Math.abs(change);
    if (move > largestMove) {
      moverIndex = index;
      largestMove = move;
    }
    return {
      symbol: quote.symbol,
      priceText: formatPrice(quote.price),
      changeText: formatChange(change),
    };
  });
  const staleTickers = quotes
    .filter((quote) => isStale(quote, now))
    .map(({ symbol, lastUpdateAt }) => ({
      symbol,
      secondsSinceUpdate: Math.floor((now - lastUpdateAt) / 1000),
    }));

  return {
    tickerCount: rows.length,
    staleThresholdSeconds: STALE_AFTER_MS / 1000,
    staleCount: staleTickers.length,
    biggestMover: rows[moverIndex],
    staleTickers,
    rows,
  };
}

export function templateSummary(facts: SummaryFacts): string {
  const { symbol, priceText, changeText } = facts.biggestMover;
  const mover = `Biggest mover: ${symbol} at ${priceText} (${changeText} since open).`;
  if (facts.staleTickers.length === 0) return `${mover}\nNo tickers are stale.`;

  const stale = facts.staleTickers.map(
    ({ symbol, secondsSinceUpdate }) =>
      `${symbol} (no update for ${secondsSinceUpdate}s)`,
  );
  return `${mover}\nStale: ${stale.join(", ")}.`;
}

function roundNumber(value: number): number {
  return Number(value.toFixed(2));
}

export function numbersAreValid(text: string, facts: SummaryFacts): boolean {
  const allowed = new Set([
    facts.tickerCount,
    facts.staleCount,
    facts.staleThresholdSeconds,
    ...facts.staleTickers.map(({ secondsSinceUpdate }) => secondsSinceUpdate),
  ]);
  for (const { priceText, changeText } of facts.rows) {
    allowed.add(roundNumber(Number(priceText.replace(/[₹,]/g, ""))));
    allowed.add(roundNumber(Math.abs(Number(changeText.replace(/[%,]/g, "")))));
  }

  const numbers = text.replace(/\bT\d{2}\b/g, "").match(/\d[\d,]*(?:\.\d+)?/g);
  return (numbers ?? []).every((number) =>
    allowed.has(roundNumber(Number(number.replace(/,/g, "")))),
  );
}

export function summaryIsValid(text: string, facts: SummaryFacts): boolean {
  const lines = text.split("\n").filter((line) => line.trim());
  const mentioned: string[] = text.match(/\bT\d{2}\b/g) ?? [];
  return (
    lines.length >= 2 &&
    lines.length <= 3 &&
    numbersAreValid(text, facts) &&
    mentioned.every((symbol) =>
      facts.rows.some((row) => row.symbol === symbol),
    ) &&
    mentioned.includes(facts.biggestMover.symbol) &&
    facts.staleTickers.every(({ symbol }) => mentioned.includes(symbol))
  );
}
