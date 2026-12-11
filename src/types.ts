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
