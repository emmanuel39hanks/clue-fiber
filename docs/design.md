# Design

## Components

```
customer wallet ──invoice payment──▶ business Fiber node ──keysend──▶ owner 1
                                          │                ──keysend──▶ owner 2
                                          │                ──keysend──▶ owner 3
                                          │
                     split engine (polls the node, records every share in SQLite)
                                          │
                     ownership table: a cell on CKB (read every 5 s)
```

- **Businesses and sign-in** (`engine/src/auth.ts`, `engine/src/store.ts`). A user signs a one-time challenge with their CKB wallet; the server verifies it with CCC and issues a 24-hour session bound to the wallet's verified identity. A business belongs to the identity that created it. Only that wallet can take sales, retry shares or register a new split. The demo business is public.
- **Business Fiber node.** Holds the channels: one inbound from customers (or a public node that routes to them), one outbound to each owner.
- **Split engine** (`engine/src/engine.ts`). Creates invoices, watches them, and pays each owner. It talks to the node over JSON-RPC (`engine/src/fiber.ts`); the node's RPC is never exposed to browsers.
- **Store** (`engine/src/store.ts`). SQLite with `synchronous=FULL`. Every sale, every share and every ownership table version the engine has seen.
- **API** (`engine/src/server.ts`). JSON over HTTP plus a server-sent-events stream that tells the app when something changed.

## The split

`engine/src/split.ts`. Shares are in basis points (10,000 = 100%) and must add up to exactly 100%. Each share is rounded down to whole base units; the few units lost to rounding go to the owner with the largest share, so the shares always add up to the sale. An owner whose share rounds to zero is skipped rather than sent a zero payment.

A sale is split with the table that is current **when the invoice is found paid**, and the sale records that table's version.

## Payment states and the never-pay-twice rules

Each owner's share of a sale is one row with one of these states:

| State | Meaning |
|---|---|
| `held` | The owner has no Fiber node yet; the share waits on the business node and is sent when the owner's key is added to the split |
| `pending` | Waiting to be sent, or waiting for its next retry |
| `sending` | Claimed by the engine; the keysend call is about to be made |
| `inflight` | The node accepted the keysend and returned its payment hash |
| `success` | The node reports the payment succeeded: the owner has the money |
| `failed` | Gave up after 5 attempts; the money stays with the business |
| `unknown` | We cannot tell whether a payment went out; held for a manual check |

Rules:

1. **Shares are created once.** Marking a sale paid and inserting its shares happen in one transaction, guarded by the sale still being `open`, with a unique (sale, owner) constraint.
2. **A share is claimed before it is sent.** `pending → sending` is a conditional update, so two polls can never send the same share.
3. **Only a definite failure is retried automatically.** If the node rejects the keysend, or reports the payment `Failed`, no money moved and a new keysend is safe; it is retried with exponential backoff (0.5 s doubling, capped at 30 s).
4. **An uncertain send is never retried automatically.** If the RPC call times out or the connection drops mid-request, the payment may have gone out. The share becomes `unknown` and waits for an operator, who checks the node and presses Retry only if it did not. A refused connection (the node is down) is not uncertain: nothing was sent, so it is retried normally.
5. **A sent payment is never queued again.** If the keysend succeeded but recording it fails, the share stays `sending`; it is never put back to `pending`.
6. **A restart cannot double-pay.** On start, any share still `sending` becomes `unknown`. On shutdown the engine finishes the poll in progress before exiting, so a deploy does not leave sends half-recorded.
7. **One bad item does not stop the rest.** Each sale and each in-flight share is checked on its own; an error is recorded and the others carry on.

These rules are covered by `engine/test/engine.test.ts`.

## The ownership registry on CKB

`engine/src/ckb.ts` (engine) and `web/lib/registry.ts` (the browser, which builds and signs the transactions with the user's wallet). Each business's split is one cell with a **Type ID** type script, locked by the wallet that created the business. Its data is UTF-8 JSON:

```json
{"app":"clue","schema":1,"business":"<business id>","version":2,
 "owners":[{"id":"ama","name":"Ama","pubkey":"02…"|null,"address":"ckt1…"|null,"bps":5000}, …]}
```

- **Why Type ID.** Anyone can create a cell under someone else's lock, so a lock alone cannot prove who wrote a table. The Type ID script allows exactly one live cell per type ID, and the next one can only be created by consuming the current one, which needs the admin key. The engine pins the type ID (`REGISTRY_TYPE_ARGS`), so cells anyone else creates are ignored. This is tested on testnet: a forged "version 999" cell under the admin lock was ignored.
- **Reading.** The engine finds the live cell by its type script and accepts it only if its transaction is committed, it is locked by the admin lock and its data is a valid record for this business. Reads use their own CKB client, so the engine never sees the admin's own unconfirmed transactions.
- **Publishing.** The new version must be higher. The transaction consumes the current cell and creates the next one with the same type ID, so the chain keeps the full history. The engine switches to it once the transaction is committed.
- **Trust.** Anyone can read the table. Only the business's wallet can change it, and the engine checks the cell is locked by that wallet and names that business. Requiring the owners' signatures (multisig) is on the roadmap.

## The hosted demo network

`engine/Dockerfile` and `engine/deploy/start.sh` run five Fiber testnet nodes (customer, business, three owners) and the engine in one container. Node keys and the registry admin key are generated on first boot inside the data volume and never printed.

`engine/scripts/demo-network.ts` runs on every start and is safe to repeat:

1. Funds each node and the admin key from the CKB testnet faucet when its balance is low (at most one claim per address per day).
2. Connects the peers and opens the channels one at a time (opening several at once makes them compete for the same coins), waiting until each is ready.
3. Publishes the first ownership table if none exists.
4. Every two minutes, if the demo customer is running low, moves the owners' test earnings back to the customer through the business. This is demo upkeep only.

Public endpoints that move funds are rate limited: new sales 6 per client per minute (60 overall), demo payments 4 per client per minute (30 overall). Behind the host's proxy the client is the right-most `X-Forwarded-For` address, which a client cannot forge. Sales are capped at 20 testnet CKB. Every POST must be `application/json`, so a plain cross-site form cannot trigger one. Publishing a new split and retrying a share need the operator's admin token; without a configured token those endpoints are off. Live event streams are capped at 200 in total and 5 per client.

Node keys and the admin key are generated inside the container's data volume on first boot and never printed. Each Fiber node is restarted if it stops.

## Limits

- Owner payouts come from the business node's outbound channel balance; a busy business needs enough liquidity towards each owner, or routing through well-funded public nodes.
- One engine process per business node. The rate limiter and the event stream are in memory.
- The engine polls the node (every 400 ms); Fiber v0.10.1 has no push notification for paid invoices over RPC.
