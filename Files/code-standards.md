# Code Standards

## General

- Keep modules small and single-purpose. A file that generates prices should
  not also validate requests or format the UI.
- Fix root causes. Do not layer workarounds, especially around the simulator
  singleton and the duplicate/late tick rule.
- Write simple code that Ankur can explain line by line.

## TypeScript

- Strict mode on
- Avoid `any`. Use explicit types for `Tick`, `Quote`, and the summary facts
  (all defined in `src/types.ts`).
- Validate unknown external input (query params, request bodies, MCP tool
  arguments, LLM output) at the boundary before trusting it.

## Next.js (App Router)

- Route handlers live in `src/app/api/*/route.ts`. One responsibility per route.
- Validate input before any logic runs. Return 400 with
  `{ error: "<clear message>" }` for bad input.
- All simulator, store, and summary logic lives in `src/lib/`, not inside
  route files. Routes only call into `lib/`.
- Mark routes that must not be cached or prerendered with
  `export const dynamic = "force-dynamic"`.
- Use client components (`"use client"`) only where needed, which is the live
  watchlist UI. Everything else stays on the server.

## Simulator and Store

- The simulator is started once per process and kept on `globalThis` so hot
  reload does not create a second timer.
- Keep the generator (makes the true tick) separate from the delivery layer
  (duplicates, delays, freezes).
- Keep `applyTick` a small pure function so the `seq` rule is easy to test and
  explain.
- Use only the in-memory `Map`. No files, no database.

## SSE and Live Updates

- Send events in valid SSE format (`data: <json>\n\n`).
- Remove listeners and clear timers when the client disconnects.
- On the client, close the `EventSource` in the effect cleanup.

## MCP and LLM

- MCP tool input is validated with the same function and messages as
  `/api/quotes`.
- MCP error messages must say what was wrong and how to fix the call.
- The LLM is called only from `/api/summarize` on the server, with the key
  from `process.env.OPENROUTER_API_KEY`.
- The LLM never calculates. Compute facts in code, then check every number in
  the response against those facts.

## File Organization

See the folder structure in `architecture.md`. Do not create new top-level
folders without a reason.

## Git

- Commit after each level, and after any meaningful fix
- Use short, clear messages, for example `feat: level 1 simulator and quotes api`
- Never squash or rewrite history

## Formatting

- Run `npx prettier --write .` before each commit
- Format as you go. Do not write dense, unindented code even as a draft.
