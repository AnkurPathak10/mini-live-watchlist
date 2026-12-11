"use client";

import { useEffect, useState, type ReactNode } from "react";
import { z } from "zod";
import {
  applySnapshot,
  applyTick,
  WATCHLIST,
  type WatchlistState,
} from "@/lib/watchlist";
import SummaryPanel from "./SummaryPanel";
import TickerRow from "./TickerRow";

type Status = "connecting" | "live" | "reconnecting";

const statusText: Record<Status, string> = {
  connecting: "Connecting...",
  live: "Live",
  reconnecting: "Reconnecting...",
};

const tickSchema = z.object({
  symbol: z.string(),
  price: z.number().positive(),
  seq: z.number().int().positive(),
  ts: z.number().int().nonnegative(),
});

const snapshotSchema = z.object({
  quotes: z.array(
    tickSchema.extend({
      openPrice: z.number().positive(),
      ageMs: z.number().nonnegative(),
    }),
  ),
});

function readEvent(event: MessageEvent<string>): unknown {
  try {
    return JSON.parse(event.data);
  } catch {
    return null;
  }
}

export default function Watchlist({ children }: { children: ReactNode }) {
  const [watchlist, setWatchlist] = useState<WatchlistState | null>(null);
  const [now, setNow] = useState(0);
  const [status, setStatus] = useState<Status>("connecting");

  useEffect(() => {
    const es = new EventSource("/api/stream?symbols=" + WATCHLIST.join(","));
    let current: WatchlistState = {};

    es.onopen = () => setStatus("live");
    es.onerror = () => setStatus("reconnecting");
    es.addEventListener("snapshot", (event: MessageEvent<string>) => {
      const snapshot = snapshotSchema.safeParse(readEvent(event));
      if (!snapshot.success) return;

      const receivedAt = Date.now();
      current = applySnapshot(snapshot.data.quotes, receivedAt);
      setWatchlist(current);
      setNow(receivedAt);
    });
    es.addEventListener("tick", (event: MessageEvent<string>) => {
      const result = tickSchema.safeParse(readEvent(event));
      if (!result.success) return;

      const tick = result.data;
      const next = applyTick(current, tick, Date.now());
      if (next === current) {
        if (process.env.NODE_ENV === "development") {
          const seq = Object.hasOwn(current, tick.symbol)
            ? current[tick.symbol].seq
            : "no row";
          console.debug(`ignored ${tick.symbol} seq ${tick.seq} (have ${seq})`);
        }
        return;
      }

      current = next;
      setWatchlist(current);
    });

    return () => es.close();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const visibleStatus =
    status === "live" && watchlist === null ? "connecting" : status;

  return (
    <>
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        {children}
        <span className="text-muted text-sm" role="status">
          {statusText[visibleStatus]}
        </span>
      </header>
      {watchlist && (
        <>
          <ul className="divide-line border-line bg-surface divide-y rounded-xl border">
            {WATCHLIST.map((symbol) => {
              const row = watchlist[symbol];
              return row ? (
                <TickerRow key={symbol} row={row} now={now} />
              ) : null;
            })}
          </ul>
          <SummaryPanel />
        </>
      )}
    </>
  );
}
