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
