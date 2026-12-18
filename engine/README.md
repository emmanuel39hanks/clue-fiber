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
| `BUSINESS_RPC` | `http://127.0.0.1:8237` | The business's Fiber node JSON-RPC |
| `OWNERSHIP_SOURCE` | `ckb` | `ckb` reads the registry cell; `file` reads `OWNERSHIP_FILE` (local development) |
| `ADMIN_KEY_FILE` | – | Registry admin private key file. Lets the API publish a new split, and gives the registry address |
| `REGISTRY_ADDRESS` | – | Registry admin address, if the engine should only read (no key) |
| `REGISTRY_TYPE_ARGS` | – | The registry cell's Type ID args (printed when the registry is created). Pins which cell is the split |
| `REGISTRY_TYPE_ARGS_FILE` | `<db dir>/registry-type-args` | Read when `REGISTRY_TYPE_ARGS` is unset; the hosted demo writes it on first boot |
| `CKB_RPC` | public testnet | CKB node RPC with indexer |
| `CLUE_DB` | `./data/clue.db` | SQLite file |
| `PORT`, `HOST` | `8787`, `127.0.0.1` | Where the API listens |
| `ALLOWED_ORIGINS` | localhost | Comma-separated origins allowed by CORS |
| `MAX_SALE_CKB` | `100` | Largest sale the API accepts |
| `ADMIN_TOKEN` | – | Required in `x-admin-token` to publish a split or retry a share. Unset: those endpoints are off |
| `DEMO_CUSTOMER_RPC` | – | A node that pays invoices for the "Pay as demo customer" button. Off unless set |
| `TRUST_PROXY` | `false` | Use `X-Forwarded-For` for rate limiting (only behind a proxy that sets it) |

## API

| Method and path | What |
|---|---|
| `GET /api/health` | Engine status and the last error, if any |
| `GET /api/state` | Ownership table, its history, owners' totals, channels, recent sales with their shares |
| `GET /api/events` | Server-sent events: `change` whenever a sale or share changes |
| `POST /api/sales` | `{"amount":"4.5","description":"Flat white"}` → a sale with its Fiber invoice |
| `GET /api/sales/:id` | One sale and its shares |
| `POST /api/demo/pay/:id` | The demo customer node pays the sale's invoice (only when `DEMO_CUSTOMER_RPC` is set) |
| `GET /api/ownership/onchain` | The live registry cell: out point, version, owners |
| `POST /api/ownership` | `{"owners":[{"id","name","pubkey","bps"}]}` → publishes the next version on CKB (admin token) |
| `POST /api/shares/:id/retry` | Requeue a `failed` or `unknown` share after checking the node (admin token) |

Amounts are CKB as decimal strings. POST bodies must be `application/json`.

## Scripts

- `scripts/publish-ownership.ts <table.json>` creates the registry on CKB testnet (printing its Type ID args), or publishes the next version when `REGISTRY_TYPE_ARGS` is set. Needs `ADMIN_KEY_FILE`.
- `scripts/demo-network.ts` sets up and maintains the hosted demo network (see the design doc).

## Hosted demo

`Dockerfile` builds one container with fnn v0.10.1 (checksum-verified), five testnet nodes and the engine; `deploy/start.sh` is its entrypoint. Mount a volume at `/data`: node keys, the admin key and the database live there and are generated on first boot.
