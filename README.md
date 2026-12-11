# Mini Live Watchlist

A local Next.js and TypeScript app that simulates prices for 20 tickers and
streams five of them to a live watchlist. All four assignment levels are
implemented. Prices come from the simulator and reset when the server restarts.

## Run locally

From the repository root, use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The watchlist, quotes API, MCP
tool, and built-in summary work immediately.

## Enable OpenRouter summaries

Copy [`.env.example`](.env.example) to `.env.local` in the repository root.
Use these settings and fill the blank `OPENROUTER_API_KEY` value with your own
OpenRouter key.

```dotenv
OPENROUTER_API_KEY=
OPENROUTER_MODELS=google/gemma-4-31b-it:free,nvidia/nemotron-3.5-lightning:free,openrouter/free
```

Restart `npm run dev` after editing `.env.local`. Keep the real key in
`.env.local`, which Git ignores. The app tries up to three free models in the
configured order. A blank key, provider failures, or rejected answers produce
a built-in summary from the same snapshot.

## Level 1

Open [a valid quotes request](http://localhost:3000/api/quotes?symbols=T01,T02)
to see the two symbols, prices, sequence numbers, and timestamps in request
order. Open [an invalid quotes request](http://localhost:3000/api/quotes?symbols=T99)
to verify the HTTP 400 response and valid symbol range.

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

## Level 3

`mcp-handler` mounts the official MCP server as a Next.js route at
`http://localhost:3000/api/mcp`. The `get_quote` tool accepts an array of
symbols or a comma-separated string and returns the latest INR quotes from
the same in-memory store as the REST API.

1. Leave `npm run dev` running and start
   `npx @modelcontextprotocol/inspector --web` in a second terminal.
2. In Inspector, choose **Add Servers → Add manually** if shown. Select
   **Streamable HTTP**, enter `http://localhost:3000/api/mcp`, and connect.
3. Open **Tools** and select **get_quote**. Use **List Tools** if your
   Inspector version shows that button.
4. In the **symbols** field, enter `["T01","T02"]` and click **Execute Tool**.
   Both quotes should appear in order. To test validation, execute the tool
   with `["T99"]`. The error includes the valid range and an example of a
   corrected call.

## Level 4

Click **Summarize** on the watchlist to get a timestamped snapshot of the
biggest mover and stale tickers. The server calculates both from simulated
quotes and sends the formatted facts to OpenRouter. It checks the resulting
numbers against those facts and falls back to a two-line template if no
answer passes.

When an answer passes validation, the summary caption shows the model name
and snapshot time. The built-in summary shows the snapshot time.

Test the route from PowerShell with:

```powershell
curl.exe -X POST http://localhost:3000/api/summarize -H "Content-Type: application/json" --data-raw '{"symbols":["T01","T02","T03","T04","T05"]}'
```

The response includes the summary and a `source` of `ai` or `fallback`.

## Checks

```sh
npm run lint
npx tsc --noEmit
```

See the [Progress Tracker](Files/progress-tracker.md) for verification results.
With more time, I would automate the checks for stale ticker recovery and
rejected model responses.

## AI mistake log

Codex helped scaffold the app and implement and verify the four levels. It first tried
to run `create-next-app` in the repository root. The CLI rejected the existing
`Files/` directory, so Codex generated the scaffold in a temporary directory
and moved the generated files into the root.
