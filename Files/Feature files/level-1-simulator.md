# Feature: Level 1 - Price Simulator and Quotes API

Status: must have. Build this first. Do not start Level 2 until it works.

Read `architecture.md`, `code-standards.md` and `ai-workflow-rules.md` first.
This file only adds the details of Level 1.

## Goal

A server-side simulator that produces fake prices for 20 tickers and
deliberately sends them badly (duplicates, late ticks, freezes). A store keeps
the latest correct price per ticker. `GET /api/quotes` returns those prices.

## Scope

In scope:

- Simulator for `T01` to `T20`
- Misbehaving delivery layer
- In-memory store with the `seq` rule
- Symbol validation
- `GET /api/quotes`

Out of scope (later levels): the SSE route, the watchlist page, MCP, the LLM summary.

## Files to Create

```
src/types.ts
src/lib/validate.ts
src/lib/store.ts
src/lib/simulator.ts
src/app/api/quotes/route.ts
```

## Types (`src/types.ts`)

```ts
export interface Tick {
  symbol: string; // "T01" ... "T20"
  price: number; // rounded to 2 decimals
  seq: number; // +1 per ticker, starts at 1
  ts: number; // Date.now() when the tick was generated
}

export interface Quote extends Tick {
  openPrice: number; // price of the first tick, used for change % in Level 2
  lastUpdateAt: number; // Date.now() when the store last ACCEPTED a tick
}
```

## Simulator Rules (`src/lib/simulator.ts`)

### Setup

- Symbols are `T01` to `T20` (two-digit number, zero padded).
- Each ticker starts at a random price between 100 and 5000, rounded to 2 decimals.
- The first tick of each ticker has `seq = 1`. Put it into the store right away,
  so `/api/quotes` always has data.

### Generator (makes the true tick)

- A `setInterval` runs every 1000 ms. For each ticker that is not frozen:
  1. `seq += 1`
  2. `price = price * (1 + r)`, where `r` is a random number between -0.005 and +0.005
  3. Round to 2 decimals. Never let the price go below 0.01.
  4. Create the tick `{ symbol, price, seq, ts: Date.now() }`
  5. Pass it to the delivery layer
- The generator always works from its own true last price and `seq`. It never
  reads from the store, because the store can be behind.

### Delivery layer (misbehaves on purpose)

For every generated tick, roll one random number `x` from 0 to 1:

| Roll       | What happens                                                                                  |
| ---------- | --------------------------------------------------------------------------------------------- |
| `x < 0.1`  | **Duplicate**: deliver the tick now, then deliver the same tick again after 0 to 500 ms       |
| `x < 0.2`  | **Late**: delay delivery by 1500 to 3000 ms, so newer ticks (higher `seq`) arrive first       |
| otherwise  | **Normal**: deliver right away                                                                |

This gives about 10% duplicates and about 10% late ticks. A tick is never both.

`deliver(tick)` does two things:

1. Calls `store.applyTick(tick)`
2. Notifies every subscriber with the raw tick (even duplicates and late ones)

Subscribers are used by the SSE route in Level 2. Export `subscribe(listener)`
that returns an `unsubscribe` function. Do not build the SSE route now.

### Freeze (stops updating for 8 seconds)

- A second `setInterval` runs every 20000 ms.
- It picks one random ticker that is not already frozen and freezes it for
  8000 ms (`frozenUntil = Date.now() + 8000`).
- A frozen ticker is skipped by the generator: no new tick and no `seq` change.
- Ticks of that ticker that were already delayed may still arrive. That is fine.
  The store ignores them if they are old.

### Singleton (very important)

- Next.js dev mode reloads modules, which would start a second simulator.
- Keep the simulator on `globalThis` and start it only once:

```ts
const g = globalThis as unknown as { __simulator?: Simulator };
export function ensureSimulator(): Simulator {
  if (!g.__simulator) g.__simulator = createAndStartSimulator();
  return g.__simulator;
}
```

- Every route that needs data calls `ensureSimulator()` first. The simulator
  starts on the first request.
- The store must also be kept on `globalThis` (same pattern), so the simulator
  and the routes always share one store.

## Store Rules (`src/lib/store.ts`)

- One `Quote` per symbol in a `Map<string, Quote>`.
- `applyTick(tick): boolean`
  - If there is no quote yet for the symbol, store it. Set `openPrice = tick.price`.
  - Otherwise accept only if `tick.seq > current.seq`. If accepted, update
    `price`, `seq`, `ts` and set `lastUpdateAt = Date.now()`.
  - Return `true` if accepted, `false` if ignored.
  - Duplicates (`seq` equal) and late ticks (`seq` lower) are ignored.
    Ignored ticks must NOT change `lastUpdateAt`.
- `getQuote(symbol): Quote | undefined`
- `getQuotes(symbols: string[]): Quote[]`
- `ALL_SYMBOLS`: the list `T01` to `T20`, exported (validation uses it).

## Validation (`src/lib/validate.ts`)

One function, reused later by the MCP tool:

```ts
export type ParseResult =
  | { ok: true; symbols: string[] }
  | { ok: false; error: string };

export function parseSymbols(raw: string | null | undefined): ParseResult;
```

Steps, in this order:

1. Split by `,`, trim each part, make it uppercase, drop empty parts.
2. If the list is empty (missing param, empty string, only commas) return the error below.
3. If there are more than 20 entries (counted before removing duplicates) return the error below.
4. If any symbol is not in `ALL_SYMBOLS`, return the error below (name the first bad symbol).
5. Remove duplicates, keeping the order. Return `{ ok: true, symbols }`.

Error messages (keep them exactly like this, the MCP tool reuses them):

| Case            | Message                                                                                            |
| --------------- | -------------------------------------------------------------------------------------------------- |
| Empty / missing | `No symbols provided. Pass a comma-separated list, for example symbols=T01,T02. Valid symbols are T01 to T20.` |
| More than 20    | `Too many symbols (N). You can request at most 20 symbols at a time.`                              |
| Unknown symbol  | `Unknown symbol "T99". Valid symbols are T01 to T20.`                                              |

## API Contract (`src/app/api/quotes/route.ts`)

`GET /api/quotes?symbols=T01,T02`

- Add `export const dynamic = "force-dynamic"`.
- Call `ensureSimulator()`, then `parseSymbols(searchParams.get("symbols"))`.
- If not ok: status **400**, body `{ "error": "<message>" }`.
- If ok: status **200**, body:

```json
{
  "quotes": [
    { "symbol": "T01", "price": 1203.5, "seq": 42, "ts": 1765440000000 },
    { "symbol": "T02", "price": 311.2, "seq": 41, "ts": 1765440000000 }
  ]
}
```

- `quotes` follows the order of the request.
- Each quote contains only `symbol`, `price`, `seq`, `ts`.
- Only `GET` is supported.

## How to Test

Run `npm run dev`, then:

```bash
curl "http://localhost:3000/api/quotes?symbols=T01,T02"     # 200, two quotes
curl "http://localhost:3000/api/quotes?symbols=T01"         # run again after 2 seconds: seq and price changed
curl -i "http://localhost:3000/api/quotes?symbols=T99"      # 400 unknown symbol
curl -i "http://localhost:3000/api/quotes?symbols="         # 400 empty
curl -i "http://localhost:3000/api/quotes"                  # 400 empty (missing param)
curl -i "http://localhost:3000/api/quotes?symbols=T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01,T01"   # 400 too many (21)
```

Prove the misbehavior is real. Add a temporary dev-only counter in `deliver`
and log, once every 10 seconds: ticks delivered, duplicates ignored, late
ticks ignored. Both ignored counts should be above 0 and roughly 10% each.
Remove the log before the final commit, or keep it behind `NODE_ENV === "development"`.

For the freeze: watch one ticker's `seq` with repeated requests. Every 20
seconds one ticker's `seq` should stop changing for about 8 seconds.

## Acceptance Checklist

- [ ] 20 tickers, `T01` to `T20`, start prices between 100 and 5000
- [ ] Every second each active ticker moves by at most 0.5%, and `seq` goes up by exactly 1
- [ ] About 10% duplicate and about 10% late deliveries (checked with the counter)
- [ ] The store never goes backwards: `seq` from `/api/quotes` only increases
- [ ] Every 20 seconds one ticker freezes for about 8 seconds
- [ ] Only one simulator runs, even after editing a file in dev mode (log a line on start, it must print once)
- [ ] `/api/quotes` returns 200 with quotes in request order
- [ ] 400 with a clear message for unknown symbol, empty list, missing param, and more than 20 symbols
- [ ] No `any` types, `npx tsc --noEmit` passes, Prettier run
- [ ] `progress-tracker.md` updated and the work is committed

Suggested commit message: `feat: level 1 simulator and quotes api`

## Notes for the README

- How duplicates and late ticks are handled: the store accepts a tick only if
  its `seq` is greater than the stored one.
- Why the simulator is on `globalThis`: dev hot reload would start a second one.
