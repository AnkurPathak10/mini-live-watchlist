# Feature: Level 2 - Live Watchlist Page

Status: must have. Start only after Level 1 is finished, tested and committed.

Read `architecture.md`, `code-standards.md`, `ui-context.md` and
`ai-workflow-rules.md` first. This file only adds the details of Level 2.

## Goal

A page that shows a watchlist of 5 tickers (`T01` to `T05`) with price and
change %, updating live without a refresh. Two rules must always hold:

1. A late (older) tick never overwrites a newer price.
2. A ticker with no update for more than 5 seconds is clearly shown as stale.

## Mechanism: SSE

Server-Sent Events. Reasons (also go in the README): data only flows from
server to browser, it needs no extra library, and `EventSource` reconnects by
itself.

## Scope

In scope:

- `GET /api/stream` (SSE route)
- Watchlist page with live prices, change %, stale badge, connection status
- Client-side `seq` rule and stale detection
- A dev-only helper to force a freeze (for testing and the demo video)

Out of scope: the Summarize button (Level 4), MCP, charts, adding or removing tickers.

## Files to Create or Change

```
src/lib/watchlist.ts              (new) constants + pure functions
src/app/api/stream/route.ts       (new) SSE route
src/components/Watchlist.tsx      (new) client component, owns the stream and state
src/components/TickerRow.tsx      (new) one row
src/app/page.tsx                  (change) renders <Watchlist />
src/lib/simulator.ts              (change) add freezeTicker() for the dev helper
src/app/api/dev/freeze/route.ts   (new) dev-only, see the last section
```

Add `lib/watchlist.ts` and `api/dev/freeze` to the folder structure in
`architecture.md` once they exist.

## Shared Logic (`src/lib/watchlist.ts`)

Pure functions, no React, no browser APIs. They are easy to test and explain.

```ts
export const WATCHLIST = ["T01", "T02", "T03", "T04", "T05"];
export const STALE_AFTER_MS = 5000;

export interface RowState {
  symbol: string;
  price: number;
  seq: number;
  openPrice: number;
  lastUpdateAt: number; // client time (Date.now()) when a newer tick was last accepted
}

export type WatchlistState = Record<string, RowState>;

// Snapshot is authoritative: it replaces the whole state.
export function applySnapshot(snapshot: SnapshotQuote[], now: number): WatchlistState;

// Accept only if tick.seq > current.seq. Otherwise return the SAME state object.
export function applyTick(state: WatchlistState, tick: Tick, now: number): WatchlistState;

export function isStale(row: RowState, now: number): boolean; // now - lastUpdateAt > STALE_AFTER_MS
export function changePct(row: RowState): number; // (price - openPrice) / openPrice * 100
```

Rules:

- `applyTick` ignores ticks for symbols that are not in the state.
- `applyTick` ignores a tick when `tick.seq <= current.seq` (duplicate or late).
  It must not change price, `seq`, or `lastUpdateAt` in that case.
- When a tick is accepted: update `price`, `seq`, and set `lastUpdateAt = now`.
- `applySnapshot` sets `lastUpdateAt = now - ageMs` for each quote, so a ticker
  that was already stale on the server shows as stale right away.
- The snapshot replaces local state instead of using the `seq` rule. If the
  server restarts, its `seq` values start again from 1, and the `seq` rule
  would otherwise ignore every new tick forever.

## SSE Route (`src/app/api/stream/route.ts`)

`GET /api/stream?symbols=T01,T02,T03,T04,T05`

- `export const dynamic = "force-dynamic"` and `export const runtime = "nodejs"`.
- Call `ensureSimulator()`, then `parseSymbols(...)` from Level 1.
  If invalid, return 400 `{ "error": "<message>" }` as JSON (same as `/api/quotes`).
- Return a `Response` with a `ReadableStream` and these headers:
  - `Content-Type: text/event-stream`
  - `Cache-Control: no-cache, no-transform`
  - `Connection: keep-alive`
- On start, in this order:
  1. Send one `snapshot` event with the current store quotes for the requested symbols.
  2. Subscribe to the simulator for raw ticks.
- For every delivered tick whose symbol is in the request, send a `tick` event.
  The server sends everything, including duplicates and late ticks. The client
  does the filtering. Do not filter on the server.
- Every 15 seconds send a comment line (`: ping\n\n`) to keep the connection open.
- On `request.signal` abort (client closed the page): unsubscribe, clear the
  ping interval, and close the stream. No leaked listeners.

Event format (each message ends with a blank line):

```
event: snapshot
data: {"quotes":[{"symbol":"T01","price":1203.5,"seq":42,"ts":1765440000000,"openPrice":1190.1,"ageMs":350}]}

event: tick
data: {"symbol":"T01","price":1204.1,"seq":43,"ts":1765440001000}
```

- `ageMs` in the snapshot is `Date.now() - quote.lastUpdateAt` at send time.
- Put a small helper `sseMessage(event, data)` in the route file, to build these strings.

## Watchlist Component (`src/components/Watchlist.tsx`)

- Starts with `"use client"`.
- State: `useState` or `useReducer` holding a `WatchlistState`, plus `now`
  (a number updated every 1 second) and a `status` (`"connecting" | "live" | "reconnecting"`).
- `useEffect` (runs once):
  1. `const es = new EventSource("/api/stream?symbols=" + WATCHLIST.join(","))`
  2. `es.onopen`: status `live`
  3. `es.onerror`: status `reconnecting` (do not close it, the browser retries)
  4. `es.addEventListener("snapshot", ...)`: `applySnapshot`
  5. `es.addEventListener("tick", ...)`: `JSON.parse`, check the shape, then `applyTick`
  6. Cleanup: `es.close()`. This matters because React Strict Mode runs the
     effect twice in dev. Without cleanup you would get two connections.
- A second `useEffect` with `setInterval(() => setNow(Date.now()), 1000)` and a
  `clearInterval` cleanup. This timer is what makes a row turn stale even when
  no tick arrives.
- Never call `Date.now()` during render. Use the `now` state, so the render is pure.
- Dev only: when `applyTick` ignores a tick, `console.debug` a line such as
  `ignored T03 seq 41 (have 43)`. Wrap it in `process.env.NODE_ENV === "development"`.
  It is useful for the demo video and the README.
- Until the first snapshot arrives, show "Connecting...".

## Ticker Row (`src/components/TickerRow.tsx`)

Props: `row: RowState`, `now: number`. Show, following `ui-context.md`:

- Symbol
- Price as INR with `Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" })`
- Change %: sign and 2 decimals (`+1.24%`), green up, red down, muted at 0
- If `isStale(row, now)`: an amber `STALE` badge, and the row dimmed (`opacity-60`)

## Page (`src/app/page.tsx`)

A server component with a heading and `<Watchlist />`. The layout follows `ui-context.md`.

## How to Test

Run `npm run dev` and open `http://localhost:3000`.

1. **Live updates**: 5 rows, and prices change about every second with no refresh.
2. **Network proof**: DevTools > Network > `stream` > EventStream. You should see
   `snapshot` first, then `tick` events. Some ticks repeat the same `seq`
   (duplicates), and some arrive with a lower `seq` than one already seen (late).
   Check that the price on the page never goes back to an older value. In dev
   the console shows the ignored ones.
3. **Stale**: use the dev freeze helper below on `T01`. After about 5 seconds the
   row gets the STALE badge and is dimmed. After 8 seconds the ticker resumes
   and the badge goes away on the next tick.
4. **Reconnect**: stop the dev server. The header shows "Reconnecting...", and
   after about 5 seconds all rows turn stale (no ticks arrive). Start the server
   again. Status returns to "Live" and the rows update again, even though the
   `seq` values restarted (this checks the snapshot-replaces-state rule).
5. **No leaks**: open the page, close the tab, and look at the terminal. Add a
   temporary log in the route's abort handler. It must print once per closed tab.
6. **Strict Mode**: in dev there must be only one open `stream` request after
   page load (the earlier one is closed by the cleanup).

## Dev Freeze Helper (for testing and the demo)

A freeze happens only every 20 seconds and picks any of the 20 tickers, so a
watchlist ticker freezes rarely. Add a small helper so you can show a stale row on demand:

- In `simulator.ts` export `freezeTicker(symbol: string, ms = 8000)`. It sets
  `frozenUntil` for that ticker, the same way the random freeze does.
- `src/app/api/dev/freeze/route.ts`: `GET /api/dev/freeze?symbol=T01`
  - If `process.env.NODE_ENV === "production"`, return 404.
  - Validate the symbol with `parseSymbols`. Return 400 on a bad symbol.
  - Call `freezeTicker`, return `{ "frozen": "T01", "ms": 8000 }`.
- Mention it in the README as a testing helper. The random freeze from Level 1
  is still active as the task requires.

## Acceptance Checklist

- [ ] 5 tickers (`T01` to `T05`) with price and change %, updating live without a refresh
- [ ] A late or duplicate tick never changes the price on screen
- [ ] A ticker with no accepted update for more than 5 seconds shows an amber STALE badge and a dimmed row, and it clears on the next newer tick
- [ ] Stale detection does not depend on a server message (client timer)
- [ ] Duplicates and late ticks do not refresh the stale timer
- [ ] "Connecting...", "Live" and "Reconnecting..." states work
- [ ] After a server restart the page recovers by itself
- [ ] `EventSource` and the 1-second timer are cleaned up on unmount, and the server removes its listener when the client leaves
- [ ] The simulator from Level 1 is unchanged except for `freezeTicker`
- [ ] No `any` types, `npx tsc --noEmit` passes, Prettier run
- [ ] `progress-tracker.md` updated and the work is committed

Suggested commit message: `feat: level 2 live watchlist page with sse`

## Notes for the README

- Why SSE: one-way data, no library, automatic reconnect.
- Late and duplicate ticks: the same `seq` rule on the server store and in the
  browser, since the stream sends raw ticks.
- Stale detection: client timer, `now - lastUpdateAt > 5000`, and only accepted
  ticks refresh `lastUpdateAt`.
- Snapshot on connect replaces the client state, so a server restart is safe.
