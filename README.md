# Mini Live Watchlist

Run the Next.js app locally with npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

The App Router entry point is [`src/app/page.tsx`](src/app/page.tsx).
See the [Progress Tracker](Files/progress-tracker.md) for the current status.

## AI mistake log

I first tried to run `create-next-app` in the repository root. The CLI rejected
the existing `Files/` directory, so I generated the scaffold in a temporary
directory and moved the generated files into the root.
