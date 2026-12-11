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

Level 1 is complete. Level 2 adds a live five-ticker watchlist with SSE and
stale detection. SSE fits the one-way feed and the browser reconnects
automatically. Level 3 exposes `get_quote` over MCP. Level 4 adds the summary
button and checks the LLM's output against facts computed on the server.

## AI mistake log

Codex helped scaffold the app and implement and verify Level 1. It first tried
to run `create-next-app` in the repository root. The CLI rejected the existing
`Files/` directory, so Codex generated the scaffold in a temporary directory
and moved the generated files into the root.
