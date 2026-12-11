# Architecture Context

## Project

Mini Live Watchlist: a Next.js app with a server-side fake price simulator,
a quotes API, a live watchlist page, an MCP tool, and an AI summary button.
It is a 45-minute timed task, so keep everything small and simple.

## Stack

| Layer      | Technology                                     | Role                                                         |
| ---------- | ---------------------------------------------- | ------------------------------------------------------------ |
| Framework  | Next.js (App Router) + TypeScript              | UI pages and API route handlers in one app                   |
| Live feed  | Server-Sent Events (SSE)                       | Pushes ticks from server to browser, one-way, auto-reconnect |
| Data       | In-memory `Map` on the server                  | Latest price per symbol. No database. Resets on restart      |
| MCP        | `mcp-handler` + `@modelcontextprotocol/server` | Exposes the `get_quote` tool at `/api/mcp`                   |
| Validation | Zod                                            | Shared input validation for the REST API and the MCP tool    |
| LLM        | OpenRouter (plain `fetch`)                     | Level 4 summary only. Key stays server-side in `.env.local`  |

Not used: database, auth, deployment, Redis, any state library.

## Folder Structure

```
src/
  app/
    layout.tsx               # Root App Router layout
    globals.css              # Tailwind CSS and system color scheme
    page.tsx                 # Level 2: live watchlist page
    api/
      quotes/route.ts        # Level 1: GET /api/quotes?symbols=T01,T02
      stream/route.ts        # Level 2: SSE stream of ticks
      dev/freeze/route.ts    # Level 2: development-only ticker freeze
      mcp/route.ts           # Level 3: MCP streamable HTTP endpoint
      summarize/route.ts     # Level 4: POST, builds facts, calls LLM
  lib/
    simulator.ts             # Price generator + misbehaving delivery layer
    store.ts                 # In-memory latest-price store + seq rule
    validate.ts              # Symbol validation (shared by API and MCP)
    watchlist.ts             # Watchlist constants and pure quote state updates
    get-quote.ts             # Level 3: quote tool logic
    format.ts                # Shared INR and percentage formatting
    summary.ts               # Level 4: compute facts + number check
    llm.ts                   # Level 4: server-side OpenRouter client
  components/
    Watchlist.tsx            # Table of 5 tickers
    TickerRow.tsx            # Price, change %, STALE badge
    SummaryPanel.tsx         # Summarize button and snapshot result
  types.ts                   # Tick, Quote, Facts types
```

## Core Data Types

- `Tick`: `{ symbol: string, price: number, seq: number, ts: number }`
- `Quote` (what the store keeps per symbol): latest `Tick` plus `openPrice`
  (first price, used for change %) and `lastUpdateAt` (server time).
- `seq` goes up by one per ticker. It is the only thing that decides which tick is newer.

## Simulator (Level 1)

- 20 tickers, `T01` to `T20`, each starting at a random price from 100 to 5000 (INR).
- Every 1 second, each ticker moves by a random walk of up to ±0.5%.
- Two separate layers, kept apart so they are easy to explain:
  1. **Generator**: makes the true next tick for each ticker (increments `seq`).
  2. **Delivery**: sends ticks to the store/stream, but misbehaves on purpose:
     - about 10% of ticks are delivered twice (duplicate)
     - about 10% are delayed so an older `seq` arrives after a newer one (late)
     - every 20 seconds, one random ticker stops updating for 8 seconds (freeze)
- The simulator runs once per server process. It is stored on `globalThis` so
  Next.js dev hot reload does not start a second `setInterval`.

## Store and Tick Rule

- `store.ts` holds one `Quote` per symbol in a `Map`.
- `applyTick(tick)`: accept only if `tick.seq > current.seq`. Otherwise ignore it.
  This one rule handles both duplicates (`seq` equal) and late ticks (`seq` lower).
- The same rule is applied again in the browser, because late ticks can also
  reach the client through the stream.

## API Contract

### GET /api/quotes?symbols=T01,T02 (Level 1)

- 200: `{ quotes: [{ symbol, price, seq, ts }] }` with the latest price for each symbol.
- 400 with `{ error: "<clear message>" }` for:
  - an unknown symbol (message names it and lists the valid range `T01` to `T20`)
  - an empty or missing list
  - more than 20 symbols
- Validation lives in `lib/validate.ts` and is reused by the MCP tool.

### GET /api/stream (Level 2)

- SSE (`text/event-stream`). Sends ticks for the watchlist symbols as they are
  delivered, including duplicates and late ones (the client filters them).
- Sends an initial snapshot of latest prices when a client connects.
- Includes each quote's age in the snapshot. The browser replaces its state
  with that snapshot when it reconnects, including after a server restart.
- Sends a keepalive comment every 15 seconds and cleans up its listener and
  timer when the client disconnects.

### GET /api/dev/freeze?symbol=T01 (Level 2)

- Freezes one ticker for 8 seconds in development and returns its symbol and
  the duration in milliseconds. Returns 400 for invalid input and 404 in
  production.

### GET and POST /api/mcp (Level 3)

- Stateless Streamable HTTP MCP server with one tool, `get_quote`.
- Input is `{ symbols: string[] | string }`. Output is text containing JSON
  with the same quote fields and order as the REST API.
- Invalid input returns a tool result with `isError: true` and a corrected
  call example. Symbol errors reuse the REST validation messages.
- Tested with `npx @modelcontextprotocol/inspector`.

### POST /api/summarize (Level 4)

- Accepts `{ symbols: string[] }` and uses the shared symbol validator.
- Uses the in-memory store to compute the biggest mover from the largest absolute
  change since open and identify stale tickers.
- Sends those facts to up to three configured free OpenRouter models in order.
  Checks each answer's numbers, line count, and required ticker symbols.
- Returns `{ summary, source: "ai", model }` for an accepted answer or
  `{ summary, source: "fallback", reason }` for a template summary.

## Live Page (Level 2)

- One page with a watchlist of 5 tickers (`T01` to `T05`).
- Each row shows: symbol, price, change % from the opening price, and a STALE badge.
- State lives in React state, keyed by symbol. Updates come from the SSE stream.
- A tick is applied only if its `seq` is greater than the one already shown.
- Stale: a 1-second client timer marks a row stale if `Date.now() - lastUpdateAt > 5000`.
  It clears when a newer tick arrives.
- Level 4 adds a Summarize button to this page that calls `/api/summarize`.

## Invariants

1. Prices exist only in server memory. Nothing is written to disk or a database.
2. A tick with `seq` less than or equal to the stored `seq` never changes a price,
   on the server or in the browser.
3. The simulator is started once per process (singleton on `globalThis`).
4. The LLM never calculates. Every number in the summary comes from the computed facts.
5. The OpenRouter key is read only on the server and is never committed or sent to the browser.
6. REST validation and MCP validation use the same function and the same messages.
7. Each level is finished and committed before the next one starts. Commit history is not squashed.

## Levels and Order

1. Level 1 (must): simulator and `/api/quotes`
2. Level 2 (must): live watchlist page with SSE and stale detection
3. Level 3 (should): MCP `get_quote` tool
4. Level 4 (bonus): AI summary button

A working Level 2 is better than a broken Level 4. If time runs out, stop and
write in the README how the remaining levels would be finished.
