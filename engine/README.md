# Clue engine

The split engine and its HTTP API. It watches a business's Fiber node for paid invoices and pays each owner their share by keysend, using the ownership table recorded on CKB. Design and payment-safety rules: [../docs/design.md](../docs/design.md).

Node 26+ runs the TypeScript directly (type stripping); there is no build step. Storage is the built-in `node:sqlite`. The only dependency is `@ckb-ccc/core`.

```sh
npm ci
npm test
npm start
```

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `FIBER_RPC` (or `BUSINESS_RPC`) | `http://127.0.0.1:8237` | The Fiber node that takes the businesses' payments |
| `SESSION_SECRET` | generated in the data directory | Signs sign-in sessions |
| `DEMO_ADMIN_KEY_FILE`, `DEMO_TYPE_ARGS_FILE` | – | Run the public demo business: its admin key, and the file the demo setup writes with its registry's Type ID args and transaction |
| `DEMO_BUSINESS_NAME` | `Maple Court` | The demo business's name |
| `CKB_RPC` | public testnet | CKB node RPC with indexer |
| `CLUE_DB` | `./data/clue.db` | SQLite file |
| `PORT`, `HOST` | `8787`, `127.0.0.1` | Where the API listens |
| `ALLOWED_ORIGINS` | localhost | Comma-separated origins allowed by CORS |
| `MAX_SALE_CKB` | `100` | Largest sale the API accepts |
| `ADMIN_TOKEN` | – | Operator token (`x-admin-token`) for admin actions on the public demo business. Unset: off |
| `DEMO_CUSTOMER_RPC` | – | A node that pays invoices for the "Pay as demo customer" button. Off unless set |
| `TRUST_PROXY` | `false` | Use `X-Forwarded-For` for rate limiting (only behind a proxy that sets it) |

## API

| Method and path | What |
|---|---|
| `GET /api/health` | Engine status |
| `POST /api/auth/challenge` | `{"address"}` → a one-time message to sign |
| `POST /api/auth/verify` | `{"address","message","signature":{"signature","identity","signType"}}` → session token |
| `GET /api/me` | The signed-in wallet and its businesses |
| `POST /api/businesses` | `{"name"}` → a new business (signed in) |
| `GET /api/businesses/:id` | Business details, and whether you can manage it |
| `GET /api/businesses/:id/registry` | The live split cell: out point, version, owners |
| `POST /api/businesses/:id/registry` | `{"typeArgs","txHash"}`: register the split cell your wallet published (owner) |
| `GET /api/businesses/:id/state` | Split, history, owners' totals, recent sales with their shares |
| `GET /api/businesses/:id/events` | Server-sent events: `change` whenever a sale or share of this business changes |
| `POST /api/businesses/:id/sales` | `{"amount":"4.5","description":"Flat white"}` → a sale with its Fiber invoice (owner; anyone on the demo) |
| `GET /api/businesses/:id/sales/:sale` | One sale and its shares |
| `POST /api/businesses/:id/sales/:sale/demo-pay` | The test customer node pays the invoice (when `DEMO_CUSTOMER_RPC` is set) |
| `POST /api/businesses/:id/shares/:share/retry` | Requeue a `failed` or `unknown` share after checking the node (owner) |

In the app a "sale" is shown as a **payment** (money received by the business, such as rent); the API and database keep the name `sale`. Amounts are CKB as decimal strings. POST bodies must be `application/json`. Signed-in calls send `authorization: Bearer <token>`.

## Scripts

- `scripts/publish-ownership.ts <table.json>` creates a registry cell from a key file (printing its Type ID args), or publishes the next version when `REGISTRY_TYPE_ARGS` is set. For operators; users publish from their wallet in the app.
- `scripts/demo-network.ts` sets up and maintains the hosted demo network (see the design doc).

## Hosted demo

`Dockerfile` builds one container with fnn v0.10.1 (checksum-verified), five testnet nodes and the engine; `deploy/start.sh` is its entrypoint. Mount a volume at `/data`: node keys, the admin key and the database live there and are generated on first boot.
