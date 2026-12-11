# AI Workflow Rules

## Approach

Build the Mini Live Watchlist one level at a time using a spec-driven
workflow. The context files in this folder define what to build, how to
build it, and the current progress:

- `architecture.md`: stack, folder structure, API contract, invariants
- `code-standards.md`: how the code should be written
- `ui-context.md`: how the page should look
- `progress-tracker.md`: current state (you maintain this file)

Always implement against these specs. Do not invent behavior, endpoints, or
architecture that is not defined here. If something is missing, ask Ankur
or add it as an open question in `progress-tracker.md` instead of guessing.

This is a 45-minute timed task and Ankur must explain every line of code in
a follow-up call. Prefer simple, readable code over clever shortcuts.

## Scoping Rules

- Work on one level at a time, in order: Level 1, then 2, 3, 4
- Finish and verify a level before starting the next one
- Prefer small steps that can be checked quickly (curl, browser, MCP Inspector)
- Do not add a database, auth, Redis, extra libraries, or deployment config.
  They are not part of this task.
- Do not add features that are not in the task (extra pages, charts, search, themes)

## When to Split Work

Split a step if it combines:

- Server logic (simulator, store, API routes) and UI changes
- Two different levels
- Behavior that is not clearly defined in the context files

If a change cannot be verified within a few minutes, it is too big. Split it.

## Handling Missing Requirements

- Do not guess. Ask Ankur, or write the question in `progress-tracker.md`
- If a spec is wrong or conflicts with the task PDF, say so before coding

## Protected Files

Do not modify these unless Ankur explicitly says so:

- `.env.local`: never create it with a real key, never print or commit it
- `.gitignore`: do not remove the `.env*` entries
- The invariants listed in `architecture.md`

## Keeping Docs in Sync

Update the relevant file when the implementation changes:

- Architecture, endpoints, or folder structure: `architecture.md`
- Code conventions actually followed: `code-standards.md`
- Look and layout decisions: `ui-context.md`
- Completed work and open questions: `progress-tracker.md`

## AI Mistake Log

The README must include one real place where the AI got something wrong and
how it was caught. When you make a mistake that Ankur or a test catches,
add one line to the "AI Mistakes" section of `progress-tracker.md`: what went
wrong and how it was found.

## Before Moving to the Next Level

1. The level works end to end (checked by running it, not just reading code)
2. No invariant in `architecture.md` was broken
3. `progress-tracker.md` is updated
4. `npm run dev` starts with no errors and `npx tsc --noEmit` passes
5. The work is committed with a clear message. Never squash or rewrite history.
