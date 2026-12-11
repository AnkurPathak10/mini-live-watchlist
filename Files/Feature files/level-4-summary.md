# Feature: Level 4 - AI Summary

Status: bonus. Start only after Level 3 is finished, tested and committed.
A working Level 2 beats a broken Level 4. If time is almost over, stop and
write in the README how this level would be finished.

Read `architecture.md`, `code-standards.md`, `ui-context.md` and
`ai-workflow-rules.md` first. This file only adds the details of Level 4.

## Goal

A "Summarize" button on the watchlist page that sends the watchlist to an LLM
and shows a 2 to 3 line summary: the biggest mover and any stale ticker.
Every number in the summary must come from our data, not from the model.

## Scope

In scope:

- `POST /api/summarize`
- Facts computed in code, an OpenRouter call with free models, a number check,
  and a template fallback
- A Summarize button and a summary box on the page

Out of scope: streaming the answer, chat, history, saving summaries, paid models.

## Environment File Access

Ankur allows the AI agent to read, create and edit the env file for this
assignment (it is not a live project). Ankur pastes his OpenRouter key into it.

- Use `.env.local` in the project root (Next.js loads it, and `create-next-app`
  already git-ignores it).
- Variables:

```
OPENROUTER_API_KEY=
OPENROUTER_MODELS=google/gemma-4-31b-it:free,nvidia/nemotron-3.5-lightning:free,openrouter/free
```

- Also create `.env.example` with the same names and empty values, and commit
  it. It shows which variables the README needs.
- The agent may read the key from `.env.local` to test the app.
- The repo is public, so these still hold: never commit `.env.local`, never
  print the key in terminal output, logs, API responses, the README or commit
  messages, and check `git status` before each commit to confirm `.env.local` is
  not staged.
- Next.js reads env files only at startup. After changing `.env.local`, restart `npm run dev`.

## Model Choice (free models only)

Free model names change, so the model list is a setting, not a constant.

- `OPENROUTER_MODELS` is a comma-separated list. The server tries the models in order.
- Suggested order:
  1. `google/gemma-4-31b-it:free`: an instruction-tuned model, good at following a strict format, and it answers directly without a long thinking phase
  2. `nvidia/nemotron-3.5-lightning:free`: a fast Nemotron model
  3. `openrouter/free`: OpenRouter's router that picks any available free model. Less predictable, so it is the last resort.
- Avoid very large or "reasoning" models for this job (for example the Nemotron
  Ultra or the `...reasoning` variants). Summarizing five rows is easy, so
  they only add delay, and a reasoning model can spend its token budget on
  thinking and return an empty answer.
- Free models have request limits and can be busy. The fallback list and the
  template fallback below are there for that reason.

Before starting the timer, check the key and the model once:

```bash
curl https://openrouter.ai/api/v1/chat/completions \
  -H "Authorization: Bearer $OPENROUTER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"google/gemma-4-31b-it:free","messages":[{"role":"user","content":"Reply with the word ok"}]}'
```

To see which free models exist today (ids ending in `:free`):

```bash
curl -s https://openrouter.ai/api/v1/models | grep -o '"id":"[^"]*:free"'
```

If a model id is gone, replace it in `OPENROUTER_MODELS`. No code change is needed.

## Files to Create or Change

```
src/lib/format.ts                    (new, or move from TickerRow) formatPrice, formatChange
src/lib/summary.ts                   (new) facts, template summary, number check
src/lib/llm.ts                       (new) OpenRouter call
src/app/api/summarize/route.ts       (new) POST route
src/components/SummaryPanel.tsx      (new) button + result box
src/components/Watchlist.tsx         (change) render <SummaryPanel /> below the card
.env.example                         (new)
```

If Level 2 formats price and change % inline in `TickerRow.tsx`, move that code
to `src/lib/format.ts` and use it in both places. Then the table and the summary
show exactly the same text. Also let `changePct` accept
`Pick<RowState, "price" | "openPrice">`, so the server can reuse it.

## Facts (`src/lib/summary.ts`)

The server computes everything from the in-memory store. The LLM only writes words.

```ts
export interface SummaryFacts {
  tickerCount: number;
  staleThresholdSeconds: number; // 5
  staleCount: number;
  biggestMover: { symbol: string; priceText: string; changeText: string };
  staleTickers: { symbol: string; secondsSinceUpdate: number }[];
  rows: { symbol: string; priceText: string; changeText: string }[];
}

export function buildFacts(symbols: string[], now: number): SummaryFacts;
```

Rules:

- Read each quote with `getQuotes(symbols)`.
- `changePct` is measured from `openPrice`, the same as on the page.
- `priceText` and `changeText` come from `format.ts`, for example `₹1,203.50` and `+1.24%`.
- Biggest mover = the largest absolute change %. On a tie, the first in list order.
- A ticker is stale when `now - lastUpdateAt > 5000`. `secondsSinceUpdate` is
  `Math.floor((now - lastUpdateAt) / 1000)`.
- Stale is calculated on the server from the store here. It can differ by about
  a second from what the page shows, which is fine.

## Template Summary (fallback)

```ts
export function templateSummary(facts: SummaryFacts): string;
```

Always 2 lines, built only from the facts:

```
Biggest mover: T03 at ₹1,203.50 (+1.24% since open).
Stale: T01 (no update for 7s).        // or: No tickers are stale.
```

With several stale tickers, list them separated by commas.

## Number Check (the "numbers must come from our data" rule)

```ts
export function numbersAreValid(text: string, facts: SummaryFacts): boolean;
```

1. Remove ticker names first: `text.replace(/\bT\d{2}\b/g, "")`. Otherwise the
   `01` in `T01` is read as a number.
2. Extract numbers with `/\d[\d,]*(?:\.\d+)?/g` and remove commas.
3. Build the allowed set from the facts: every price, the absolute value of every
   change %, every `secondsSinceUpdate`, `tickerCount`, `staleCount`, and
   `staleThresholdSeconds`.
4. Round both sides to 2 decimals before comparing (avoids float problems).
5. Return `true` only if every extracted number is in the allowed set.

Quick checks (do them with a throwaway script or `npx tsx`):

| Text                                       | Expected                         |
| ------------------------------------------ | -------------------------------- |
| `T03 rose 1.24% to ₹1,203.50`              | valid (`T03` is ignored)         |
| `T03 rose about 1.2% to ₹1,204`            | invalid (rounded numbers)        |
| `T03 rose 1.24% and the index is at 22000` | invalid (invented number)        |

## LLM Call (`src/lib/llm.ts`)

```ts
export async function callOpenRouter(model: string, facts: SummaryFacts): Promise<string | null>;
```

- Plain `fetch` to `https://openrouter.ai/api/v1/chat/completions`
- Headers: `Authorization: Bearer ${process.env.OPENROUTER_API_KEY}` and `Content-Type: application/json`
- Body: `model`, `temperature: 0`, `max_tokens: 300`, and two messages
- Timeout: `signal: AbortSignal.timeout(10000)`
- Return `data.choices?.[0]?.message?.content?.trim()`. Return `null` on a non-OK
  status, a timeout, a network error, or empty content. Do not throw.
- On failure `console.warn` the model id and status code only. Never log the key
  or the request headers.

System message:

```
You write a short summary of a stock watchlist.
Reply with 2 or 3 lines of plain text. No markdown, no bullet points, no title.
Use only the facts in the JSON the user sends.
Copy every number exactly as written in the JSON text fields (priceText, changeText) and in secondsSinceUpdate.
Do not calculate, round, convert, or add any other number.
Mention the biggest mover. Mention each stale ticker, or say that no ticker is stale.
```

User message: `JSON.stringify(facts)`.

## API Contract (`src/app/api/summarize/route.ts`)

`POST /api/summarize` with body `{ "symbols": ["T01","T02","T03","T04","T05"] }`

- `export const dynamic = "force-dynamic"`, `runtime = "nodejs"`.
- Call `ensureSimulator()`. Validate the body shape, then `parseSymbols(symbols.join(","))`.
  On a bad body or bad symbols return 400 `{ "error": "<message>" }`.
- `const facts = buildFacts(symbols, Date.now())`
- If `OPENROUTER_API_KEY` is empty, skip the LLM and use the fallback (reason `no_api_key`).
- Otherwise go through `OPENROUTER_MODELS` in order, at most 3 models:
  1. `text = await callOpenRouter(model, facts)`
  2. If `text` is `null`, try the next model.
  3. Check the answer. All of these must pass:
     - at most 3 non-empty lines
     - `numbersAreValid(text, facts)`
     - it contains the biggest mover's symbol, and every stale ticker's symbol if there are any
  4. If it passes, return it. If not, try the next model.
- If no model produced a valid answer, return the template summary
  (reason `llm_failed` or `validation_failed`).
- Response:

```json
{ "summary": "…", "source": "ai", "model": "google/gemma-4-31b-it:free" }
{ "summary": "…", "source": "fallback", "reason": "validation_failed" }
```

- The API always answers 200 with a summary (AI or fallback). The key and raw
  model errors never appear in the response.

## UI (`src/components/SummaryPanel.tsx`)

Follows `ui-context.md`:

- A "Summarize" button under the watchlist card. It calls `POST /api/summarize`
  with `{ symbols: WATCHLIST }`.
- While loading: button disabled and text "Summarizing...".
- Result: the summary in a box (`whitespace-pre-line`, so lines show as lines),
  with a small muted caption:
  - `source: "ai"`: `Summary by <model>`
  - `source: "fallback"`: `Generated without AI (AI unavailable or answer rejected)`
- If the request itself fails: a short error message in the box. The page must not crash.
- The summary is a snapshot. Show the time it was created in the caption
  (`new Date().toLocaleTimeString()`, computed in the click handler, not in render).

## How to Test

1. Make sure `.env.local` has the key, restart `npm run dev`, open the page.
2. Click **Summarize**. A 2 to 3 line summary appears with the model name. The
   biggest mover and its numbers match the table (small differences are normal,
   prices move every second).
3. **Stale case**: call `/api/dev/freeze?symbol=T01`, wait 6 seconds, click Summarize.
   The summary must mention `T01` as stale, with a seconds value that comes
   from the facts.
4. **Number check**: temporarily force the check to fail (or change the prompt
   to ask for a made-up index level). The API must return `source: "fallback"`,
   `reason: "validation_failed"`.
5. **No key**: empty the key and restart. The API returns the fallback with
   `reason: "no_api_key"`, and the page shows the fallback caption.
6. **Bad model**: put a fake first model id in `OPENROUTER_MODELS`. The server
   should move on to the next model (check the `console.warn` line) and still return a summary.
7. **Bad request**: `curl -X POST localhost:3000/api/summarize -H "Content-Type: application/json" -d '{"symbols":["T99"]}'` returns 400.
8. Search the repo and the browser Network tab for the key. It must not appear anywhere.

## Acceptance Checklist

- [ ] Summarize button on the page, with loading and error states
- [ ] Summary is 2 to 3 lines and mentions the biggest mover and any stale ticker
- [ ] Facts (biggest mover, change %, stale tickers) are computed in code, the LLM never calculates
- [ ] Every number in an AI summary passes the number check, otherwise the fallback is used
- [ ] `T01`-style names are ignored by the number check
- [ ] Works with free models, with a fallback to the next model, then to the template summary
- [ ] The API key is read only on the server, never committed, never logged, never returned
- [ ] `.env.example` exists, `.env.local` is not committed
- [ ] Levels 1 to 3 still work
- [ ] No `any` types, `npx tsc --noEmit` passes, Prettier run
- [ ] `progress-tracker.md` updated and the work is committed

Suggested commit message: `feat: level 4 ai summary with openrouter`

## Notes for the README

- LLM provider: OpenRouter with free models, configured by `OPENROUTER_MODELS`
  (the order is the fallback order), and why free models need a fallback.
- How numbers are protected: facts are computed in code and the model is told to
  copy them. After the answer, every number is extracted and checked against the
  facts. If a number is not in the data, a template summary is used instead.
- Setup: copy `.env.example` to `.env.local` and add a key.
- AI usage story (for the "AI got something wrong" section): a common bug is a
  number check that reads the `01` in `T01` as a number. Add your own real example.
