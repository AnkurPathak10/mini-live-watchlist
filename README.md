# Mini Live Watchlist

Run the Next.js app locally with npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

The App Router entry point is [`src/app/page.tsx`](src/app/page.tsx).
See the [Progress Tracker](Files/progress-tracker.md) for the current status.

## Level 1

Request the latest quotes with `GET /api/quotes?symbols=T01,T02`. The response
includes each requested ticker's symbol, price, sequence number, and timestamp.

The in-memory store accepts a tick only when its sequence number exceeds the
current quote's sequence number. Duplicate and late ticks leave both the
stored quote and its last update time untouched. The simulator and store live
on `globalThis` so development hot reload reuses the same timers and quotes.

## Level 2

The five-ticker watchlist uses Server-Sent Events (SSE). Prices only flow from
the server to the browser, SSE needs no extra library, and the browser's
`EventSource` reconnects automatically.

The stream sends raw ticks, including duplicates and late deliveries. The
browser uses the same sequence rule as the server. Its one-second timer
marks a row stale when `now - lastUpdateAt > 5000`. Only an accepted tick
refreshes that ticker's timestamp. The snapshot carries the current age of
each quote and replaces the browser state on reconnect, even if a server
restart reset the sequences.

With the watchlist open in development, visit
[the freeze endpoint](http://localhost:3000/api/dev/freeze?symbol=T01) in a
second tab to freeze T01 for eight seconds. The row dims and shows **STALE**
after five seconds without a newer tick. The next accepted tick clears it.

Levels 1 and 2 are complete. Level 3 will expose `get_quote` over MCP, and
Level 4 will add the summary button and verify the LLM's output against
server-computed facts.

## AI mistake log

Codex helped scaffold the app and implement and verify Levels 1 and 2. It first tried
to run `create-next-app` in the repository root. The CLI rejected the existing
`Files/` directory, so Codex generated the scaffold in a temporary directory
and moved the generated files into the root.
