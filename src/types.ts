export interface Tick {
  symbol: string;
  price: number;
  seq: number;
  ts: number;
}

export interface Quote extends Tick {
  openPrice: number;
  lastUpdateAt: number;
}

export interface SnapshotQuote extends Tick {
  openPrice: number;
  ageMs: number;
}

export interface SummaryRow {
  symbol: string;
  priceText: string;
  changeText: string;
}

export interface SummaryFacts {
  tickerCount: number;
  staleThresholdSeconds: number;
  staleCount: number;
  biggestMover: SummaryRow;
  staleTickers: { symbol: string; secondsSinceUpdate: number }[];
  rows: SummaryRow[];
}
