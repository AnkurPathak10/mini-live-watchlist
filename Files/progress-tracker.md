# Progress Tracker

## 2026-12-11

- Read the AI workflow rules, code standards, UI context, and architecture.
- Generated the Next.js scaffold with strict TypeScript, the App Router in `src/app`, Tailwind CSS, and ESLint.
- Moved the generated scaffold into the repository root and preserved the project guides.
- Added local setup instructions and the scaffold mistake log to the README.
- Retried dependency installation with a fresh registry lookup after npm could not resolve `minimatch` from cached metadata.
- Installed dependencies and generated the npm lockfile.
- Added the project title and a starter page with the specified system light and dark colors.
- Updated the architecture guide with the scaffold files.
- Verified ESLint and `tsc --noEmit`. The standard environment blocked the Next.js worker, so the development server was verified with permission to start the worker. The home page returned HTTP 200 and rendered the expected heading.
- Scaffold complete. Level 1 (simulator and quotes API) is pending.

### Level 1

- Read the Level 1 feature specification and checked it against the core guides.
- Added the shared tick and quote types, in-memory store, simulator, symbol validation, and quotes API.
- Documented the quote endpoint, sequence rule, and hot-reload behavior in the README.
- Read both pages of the task PDF. Its Level 1 requirements match the feature spec. The PDF also describes Levels 2–4 and the final submission materials.
- Verified 20 seeded quotes at sequence 1, request order, normalization, deduplication, exact validation errors, and HTTP 405 for POST.
- Observed 67 duplicates and 46 late ticks rejected across 636 deliveries in the first 30 seconds. T09 was frozen for 8 seconds. Sequences stayed monotonic through a route edit, and the simulator logged a single startup. Removed the temporary diagnostics.
- Used a controlled clock and random inputs to verify price math, raw subscriber delivery and cleanup, preservation of opening price and last update time, and singleton reuse.
- Level 1 complete. Ran Prettier, ESLint, and `tsc --noEmit`.

### Level 2

- Confirmed Level 1 was committed and read the full Level 2 feature spec and project guides.
- Added the shared watchlist logic, SSE route, keepalive and disconnect cleanup, and the development freeze endpoint.
- Built the live five-ticker page with INR prices, signed change percentages, connection status, and a client timer for stale rows.
- Updated the architecture and README with the SSE contract and freeze helper.
- Checked snapshot order and age, raw ticker filtering, duplicate and late deliveries, validation parity with the quotes route, the 15-second ping, and disconnect cleanup.
- Verified in Chrome that prices updated without refreshing, the forced freeze showed and cleared the stale badge, one stream remained open after mount, and closing the tab released its subscription. Inspected the page in both system color schemes.
- Stopped and restarted the server with the watchlist open. The browser showed Reconnecting, all rows became stale, and a new snapshot restored live updates after the server reset its sequences.
- Checked the sequence and stale boundary rules with controlled inputs and verified the freeze endpoint returns 404 in production.
- Level 2 complete. Ran Prettier, ESLint, and `tsc --noEmit`.

### Level 3

- Confirmed Level 2 was tested and committed, and read the full Level 3 spec.
- Installed `mcp-handler` and the official MCP server package at 2.5.0 with the existing Zod 4 dependency. Checked the installed handler documentation and SDK input validation.
- Registered the `get_quote` tool and reused the REST endpoint's symbol validation and quote projection.
- Verified stateless Streamable HTTP initialization and tool listing, live prices, input normalization and order, recoverable validation errors, REST parity, and the Level 2 SSE snapshot.
- Verified that calling the tool first seeds the simulator. The Inspector CLI listed the tool in both protocol eras and returned the expected success and error results for valid symbols and T99.
- Updated the architecture guide and README with the client connection and test steps.
- Connected through the Inspector browser UI over Streamable HTTP, selected `get_quote`, and verified the T01/T02 result and recoverable T99 error.
- Level 3 complete. Ran Prettier, ESLint, and `tsc --noEmit`.

### Remaining

- Level 4: AI summary with server-computed facts and a number check.
- Final submission materials described in the PDF: shared repository link, session recording, and demo video.

## Open Questions

None.

## AI Mistakes

- Ran `create-next-app` in the repository root. The CLI rejected the existing `Files/` directory. Generated the scaffold in a temporary directory and moved the generated files into the root.
