# Clue web

The landing page and the app, in Next.js. The app talks only to the engine's API (`NEXT_PUBLIC_ENGINE_URL`), never to a Fiber node directly.

```sh
npm ci
NEXT_PUBLIC_ENGINE_URL=http://127.0.0.1:8787 npm run dev   # http://localhost:3000
npm run lint
npm run build
```

## Routes

| Route | What |
|---|---|
| `/` | Landing page |
| `/app` | Sales: create a sale, show its invoice as a QR code, watch each owner's share settle; owners' totals; recent sales; shares that need attention |
| `/app/split` | The ownership table on CKB with an explorer link, its version history, and an editor to publish a new split |
| `/app/owner/[id]` | One owner's live view of their incoming shares |

## Code

- `lib/engine.ts`: typed API client and response types.
- `lib/useEngineState.ts`: live state; refetches on each server-sent `change` event and reconnects if the stream drops.
- `components/app/`: one component per concern (new sale, invoice QR, share list, owners' totals, recent sales, needs attention, split views and editor, owner stream).
- `components/SplitDemo.tsx`: the landing page's split illustration.
