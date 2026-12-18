# Clue web

The landing page and the console, in Next.js 16 (App Router, React 19, Tailwind 4). The console talks only to the engine's HTTP API (`NEXT_PUBLIC_ENGINE_URL`), never to a Fiber node directly. Wallets connect through CCC (`@ckb-ccc/connector-react`).

```sh
npm ci
NEXT_PUBLIC_ENGINE_URL=https://clue-backend-production-8b1b956c.up.railway.app npm run dev   # http://localhost:3000
npm run lint
npm run build      # production builds require NEXT_PUBLIC_ENGINE_URL
```

## Routes

| Route | What |
|---|---|
| `/` | Landing page: video hero, how it works, live splits from the demo business |
| `/app` | Connect a wallet and sign in, or open the demo; lists your businesses |
| `/app/new` | Create a business: name, owners and shares, then publish the split from your wallet |
| `/app/b/[businessId]` | Dashboard: volume, paid to owners, median split time, chart, recent sales, owners, shares needing attention |
| `/app/b/[businessId]/sales` | New sale with invoice QR; every sale with its per-owner status |
| `/app/b/[businessId]/owners` and `/owners/[ownerId]` | Owners with totals; one owner's live view of incoming shares |
| `/app/b/[businessId]/split` | The split cell on CKB with an explorer link, version history, and the editor that publishes the next version from the admin's wallet |
| `/app/b/[businessId]/activity` | Every payout as a feed, filterable by status |

The public demo business has the id `demo`.

## Code map

| Path | What |
|---|---|
| `lib/engine.ts` | Typed API client and response types (including sign-in and token storage) |
| `lib/useEngineState.ts` | Live state for a business: fetches on load and on each server-sent `change` event, reconnects if the stream drops |
| `lib/registry.ts` | Builds and signs the CKB transactions that create and replace a business's split cell, with the user's wallet |
| `lib/derive.ts`, `lib/format.ts` | Derived stats (volume, median split time, chart points) and display helpers |
| `components/app/` | The console: shell and navigation, wallet and business providers, new-sale form with QR, owner editor, chart, shared UI pieces |
| `components/` | Landing page: navbar, footer, hero video, live splits, split animation, icons |
