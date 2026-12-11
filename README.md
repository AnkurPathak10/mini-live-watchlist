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

## Level 3

`mcp-handler` mounts the official MCP server as a Next.js route at
`http://localhost:3000/api/mcp`. The `get_quote` tool accepts an array of
symbols or a comma-separated string and returns the latest INR quotes from
the same in-memory store as the REST API.

1. Leave `npm run dev` running and start `npx @modelcontextprotocol/inspector`
   in a second terminal. Use `--web` if the command starts another interface.
2. In Inspector, choose **Add Servers → Add manually** if shown. Select
   **Streamable HTTP**, enter `http://localhost:3000/api/mcp`, and connect.
3. Open **Tools** and select **get_quote**. Use **List Tools** if your
   Inspector version shows that button.
4. Run `{"symbols":["T01","T02"]}` and check that both quotes appear in order.
   Run `{"symbols":["T99"]}` to see a tool result with `isError: true`, the
   valid range, and an example of a corrected call.

## Level 4

Click **Summarize** on the watchlist to get a timestamped snapshot of the
biggest mover and stale tickers. The server calculates both from simulated
quotes and sends the formatted facts to OpenRouter. It checks the resulting
numbers against those facts and falls back to a two-line template if no
answer passes.

Copy `.env.example` to `.env.local` if you do not already have it. Set
`OPENROUTER_API_KEY` to a key issued by OpenRouter and configure the ordered
free-model list in `OPENROUTER_MODELS`:

```dotenv
OPENROUTER_MODELS=google/gemma-4-31b-it:free,nvidia/nemotron-3.5-lightning:free,openrouter/free
```

Restart `npm run dev` after editing the file. The server tries up to three
free models in order because free capacity can be rate limited. Without a
key, the same button shows the server-generated fallback.
The model call disables reasoning so the token budget is available for the
short summary.

Test the route from PowerShell with:

```powershell
curl.exe -X POST http://localhost:3000/api/summarize -H "Content-Type: application/json" --data-raw '{"symbols":["T01","T02","T03","T04","T05"]}'
```

## AI mistake log

Codex helped scaffold the app and implement and verify the four levels. It first tried
to run `create-next-app` in the repository root. The CLI rejected the existing
`Files/` directory, so Codex generated the scaffold in a temporary directory
and moved the generated files into the root.
