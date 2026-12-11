# UI Context

## Principle

One simple, clear page. Correctness matters more than design. Do not spend
time on animations, themes, or extra components.

## Styling

- Tailwind CSS (comes with `create-next-app`). No component library.
- System light and dark mode only, following the device setting
  (`prefers-color-scheme`). No manual toggle.
- System font stack. No custom fonts.

## Colors

| Role            | Light     | Dark      |
| --------------- | --------- | --------- |
| Page background | `#FFFFFF` | `#111315` |
| Surface (card)  | `#F5F7FA` | `#1C1F23` |
| Primary text    | `#11181C` | `#F2F4F5` |
| Muted text      | `#5B6572` | `#9BA3AB` |
| Border          | `#E2E6EA` | `#2E3338` |
| Price up        | `#1F9D5C` | `#30A46C` |
| Price down      | `#D93036` | `#E5484D` |
| Stale warning   | `#B7791F` | `#E0A93B` |

## Layout

Single centered column, max width about 640px.

1. **Header**: title "Live Watchlist" and a small connection status
   ("Live" or "Reconnecting...")
2. **Watchlist card**: 5 rows (`T01` to `T05`), one per ticker
3. **Summary area** (Level 4 only): "Summarize" button under the card, and a box
   below it that shows the 2-3 line summary

Below 400px, the stale badge wraps underneath the change percentage so the
price and percentage keep their space. When there is room, it stays on the
same line. Summary text wraps within the card at either width.

## Ticker Row

Each row shows, left to right:

- Symbol (bold), for example `T01`
- Price in INR, formatted like `₹1,203.50` (`Intl.NumberFormat("en-IN")`)
- Change % from the opening price, with a sign, for example `+1.24%`.
  Green when up, red when down, muted when zero.
- A **STALE** badge when the ticker has had no update for more than 5 seconds

## Stale State

- The badge is amber with the text `STALE` and is clearly visible
- The whole row is dimmed (reduced opacity) while stale
- The badge and dimming disappear as soon as a newer tick arrives

## Other States

- **Loading**: show "Connecting..." until the first snapshot arrives
- **Disconnected**: show "Reconnecting..." in the header (`EventSource` retries by itself)
- **Summarize loading**: button disabled and text "Summarizing..."
- **Summarize error**: short message in the summary box. The app must not crash.
- **Summary caption**: show the snapshot time. Include the model name when an AI answer passes validation.

## Border Radius and Spacing

| Context       | Value |
| ------------- | ----- |
| Badge / small | 6px   |
| Card / box    | 12px  |

Use consistent spacing from the Tailwind scale (`p-3`, `p-4`, `gap-2`).

## Out of Scope

Charts, sparklines, price flash animations, search, add/remove tickers,
multiple pages, and a theme toggle. Add them only if Ankur asks.
