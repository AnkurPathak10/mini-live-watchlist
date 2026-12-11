# Feature: Level 3 - MCP Tool (`get_quote`)

Status: should have. Start only after Level 2 is finished, tested and committed.

Read `architecture.md`, `code-standards.md` and `ai-workflow-rules.md` first.
This file only adds the details of Level 3.

## Goal

Expose a `get_quote` tool over MCP (streamable HTTP) that returns the latest
price for one or more symbols. Bad input must return an error message that an
LLM can understand and recover from. Show it working in MCP Inspector.

## Scope

In scope:

- An MCP server at `/api/mcp` with one tool: `get_quote`
- Reuse of the Level 1 store and `parseSymbols` validation
- Friendly, recoverable error messages

Out of scope: more tools, resources, prompts, auth, sessions, the stdio transport.

## Install

```bash
npm install mcp-handler@^2 @modelcontextprotocol/server@^2 zod@^4
```

- `mcp-handler` 2.x needs Node.js 20+, `@modelcontextprotocol/server` 2.x, and Zod 4.
- Do not rely on memory for the API. In 2.x the tool is registered with
  `server.registerTool(name, { description, inputSchema: z.object({...}) }, handler)`.
  The older `server.tool(...)` form was removed. Check the installed package's
  README or type definitions if anything does not compile.
- If the install fails because of version conflicts, use `mcp-handler@^1` with
  `@modelcontextprotocol/sdk` and `zod@^3` instead (there the tool is registered
  with `server.tool(...)`), and note this in `progress-tracker.md`.

## Files to Create

```
src/lib/get-quote.ts           pure tool logic, no MCP imports
src/app/api/mcp/route.ts       MCP route, registers the tool
```

## Tool Logic (`src/lib/get-quote.ts`)

```ts
export interface ToolResult {
  isError: boolean;
  text: string;
}

export function runGetQuote(symbols: string | string[]): ToolResult;
```

Steps:

1. Call `ensureSimulator()`.
2. Build the raw string: an array is joined with `,`, a string is used as is.
   So both `["T01","T02"]` and `"T01,T02"` work.
3. Call `parseSymbols(raw)` from Level 1.
4. If not ok, return `{ isError: true, text: error + RECOVERY_HINT }`.
5. If ok, read the quotes with `getQuotes(symbols)` and return
   `{ isError: false, text: JSON.stringify({ quotes }) }`. Each quote has only
   `symbol`, `price`, `seq`, `ts`, the same as `/api/quotes`. Prices are in INR.

```ts
const RECOVERY_HINT =
  ' Call get_quote again with a corrected list, for example {"symbols":["T01","T02"]}.';
```

Resulting error messages (the first sentence comes from Level 1):

| Case            | Message                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty list      | `No symbols provided. Pass a comma-separated list, for example symbols=T01,T02. Valid symbols are T01 to T20. Call get_quote again with ...` |
| More than 20    | `Too many symbols (N). You can request at most 20 symbols at a time. Call get_quote again with ...`                                          |
| Unknown symbol  | `Unknown symbol "T99". Valid symbols are T01 to T20. Call get_quote again with ...`                                                          |

The first message mentions `symbols=T01,T02` (URL style). That is fine, but if
it reads oddly next to the JSON example, change the Level 1 empty message to
not mention URL syntax, and update `level-1-simulator.md` too.

## MCP Route (`src/app/api/mcp/route.ts`)

- `export const dynamic = "force-dynamic"` and `export const runtime = "nodejs"`.
- Create the handler with `createMcpHandler` and register one tool:

  - name: `get_quote`
  - description: `Get the latest price (in INR) for one or more fake tickers named T01 to T20. Returns symbol, price, seq (update number) and ts (timestamp in ms) for each symbol. Pass between 1 and 20 symbols.`
  - input schema: `z.object({ symbols: z.union([z.array(z.string()), z.string()]).describe("Ticker symbols, for example [\"T01\",\"T02\"]. A comma-separated string such as \"T01,T02\" also works.") })`

- The tool handler calls `runGetQuote(symbols)` and returns:

```ts
{
  isError: result.isError,
  content: [{ type: "text", text: result.text }],
}
```

- Invalid input is returned as a normal tool result with `isError: true`. Do not
  throw. A thrown error becomes a protocol error, and many LLM clients show
  that as a vague failure.
- Export the handler for both methods: `export { handler as GET, handler as POST };`
- The path `/api/mcp` is a convention, the library does not check it. The full
  URL for clients is `http://localhost:3000/api/mcp`.
- Check what the SDK says for a missing or wrong-type `symbols` (for example a
  number). If that message is not clear, make `symbols` optional in the schema
  and handle the missing case inside `runGetQuote` with this message:
  `The "symbols" argument is required. Pass a list of ticker symbols, for example {"symbols":["T01","T02"]}.`

## How to Test

Run `npm run dev`. In a second terminal:

```bash
npx @modelcontextprotocol/inspector
```

In the Inspector page:

1. Transport type: **Streamable HTTP**
2. URL: `http://localhost:3000/api/mcp`
3. Click **Connect**
4. Tools tab > **List Tools** > select `get_quote`
5. Run these calls:

| Input                                  | Expected                                                      |
| -------------------------------------- | ------------------------------------------------------------- |
| `symbols: ["T01","T02"]`               | Two quotes (symbol, price, seq, ts), `isError` false          |
| `symbols: "T01,T02"` (string form)     | Same result                                                   |
| `symbols: ["t03"]`                     | One quote for `T03` (lowercase accepted)                      |
| `symbols: ["T99"]`                     | `isError` true, message names `T99` and says to use T01 to T20 |
| `symbols: []`                          | `isError` true, "No symbols provided..." message              |
| 21 symbols, for example `T01` repeated | `isError` true, "Too many symbols (21)..." message            |
| `symbols: 5` (wrong type) or missing   | A clear error that says what to pass (see the route notes)    |

6. Call `get_quote` for `T01` twice, 2 seconds apart. `seq` and `price` must change.

Optional quick check without Inspector (the handler is stateless, so this should work):

```bash
curl -s -X POST http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_quote","arguments":{"symbols":["T01"]}}}'
```

For the demo video, record the Inspector with one valid call and one invalid call.

## Acceptance Checklist

- [ ] `get_quote` is listed in MCP Inspector over Streamable HTTP
- [ ] A valid call returns the latest price for each requested symbol, in request order
- [ ] The tool and `/api/quotes` read the same store and use the same `parseSymbols`
- [ ] Unknown symbol, empty list, more than 20, and wrong type all return a clear message that says what was wrong and how to fix the call
- [ ] Errors are tool results with `isError: true`, not thrown exceptions
- [ ] The simulator starts if the MCP route is the first thing called (`ensureSimulator()` is used)
- [ ] Levels 1 and 2 still work
- [ ] No `any` types, `npx tsc --noEmit` passes, Prettier run
- [ ] `progress-tracker.md` updated and the work is committed

Suggested commit message: `feat: level 3 mcp get_quote tool`

## Notes for the README

- Library used (`mcp-handler` with the official MCP server package) and why:
  it mounts an MCP server as a normal Next.js route handler.
- How errors are shaped: `isError: true` with a message that says what was
  wrong, what the valid values are, and an example of a correct call.
- How to test it: the Inspector steps above.
