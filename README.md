# Clue

**Every sale, split to every owner in seconds.**

Clue pays a business's co-owners their share of each sale the moment it happens. The customer pays one Fiber invoice; the business's own Fiber node then pays every owner their cut over Fiber Network, using an ownership split that is recorded on CKB where every owner can check it.

- Live app (CKB testnet): https://www.useclue.com
- API: https://clue-backend-production-8b1b956c.up.railway.app/api/health

Built for the Fiber Network "Show Me the Use Case" product hackathon.

## The problem

Businesses with more than one owner — cafés run by friends, bands, creator collectives, small online shops with a few partners — take money all day but pay their owners rarely: once a month, from a spreadsheet, after someone does the maths. Owners wait weeks for money that was earned today, and trust wears thin when the numbers are late or unclear.

Paying each owner per sale is not practical on the usual rails. A bank transfer per sale costs too much and arrives days later. An on-chain payment per sale costs a network fee and a block wait for every share, which is more than a share of a coffee is worth.

## What Clue does

1. **Sign in with your wallet.** Connect a CKB wallet (JoyID, MetaMask, UniSat and others, through CCC) and sign a one-time message.
2. **Set up the business.** Name it and add its owners: name, CKB address, share, and their Fiber node key if they have one. Your wallet publishes the split on CKB as a cell only your wallet can change.
3. **Take payments.** Each sale is a Fiber invoice. As soon as it is paid, every owner with a Fiber node is paid their share by keysend; on testnet this completes in well under a second. Shares for owners without a node yet are held and sent once they add one.
4. **Check.** Every sale records which version of the split it was paid with. Changing the split publishes a new version from your wallet, and it applies from the next sale.

Each owner has a live view of their incoming shares. The business sees every sale, every share and its status, and anything that needs attention.

## Why Fiber and CKB

- **Fiber** makes many tiny payments practical: each share is an off-chain payment over an open channel, settled in milliseconds for a near-zero fee. Splitting every sale is only worth doing when a payment costs almost nothing.
- **CKB** holds the agreement. The ownership table is a cell that anyone can read; replacing it consumes the old cell, so the chain keeps the full history of who owned what, and when.

## What is real and what is a demo stand-in

Everything below runs on **CKB testnet and Fiber testnet** with testnet CKB (no real money).

| Part | Status |
|---|---|
| Wallet sign-in (CCC: JoyID, MetaMask, UniSat and more), verified signatures | Real |
| Businesses and owners you create, each split published from your own wallet as a CKB cell | Real, on CKB testnet |
| Fiber payments (invoice, payment, keysend to each owner) | Real, on Fiber testnet (fnn v0.10.1) |
| Held shares for owners without a Fiber node, released when they add one | Real |
| The Fiber node that takes your business's payments | Run by Clue during the testnet beta (one node for all businesses); a business running its own node is on the roadmap |
| Retries, failed and unknown payment states | Real, see [docs/design.md](docs/design.md) |
| Test customer | **Testing aid**: a Fiber node we run pays an invoice when you press "Pay as test customer". Any Fiber wallet can pay the invoice instead. |
| Demo business "Corner Café" | **Public demo**: its three owners are Fiber nodes we run, so anyone can try a full split without a wallet |
| Keeping the demo funded | **Demo upkeep**: every few minutes, test money is moved from the owner nodes back to the demo customer so the public demo never runs dry. Real owners keep what they are paid. |
| Paying in and cashing out through Bitcoin Lightning | **Not built yet** (roadmap). Planned via Fiber's Cross-Chain Hub. |

## Try it

**Without a wallet:** open https://www.useclue.com/app and choose **Explore the demo business**. Create a sale (up to 20 testnet CKB), press **Pay as test customer**, and watch each owner's share settle. Open an owner to see their live view, and **Split** to see the cell on the CKB testnet explorer.

**With your own wallet:** connect a CKB testnet wallet (JoyID works in the browser with a passkey), get some testnet CKB from https://faucet.nervos.org (about 300 CKB covers the split cell), create a business, add its owners and publish the split. Then take a sale and pay it.

## Repository layout

| Path | What |
|---|---|
| `engine/` | The split engine and its HTTP API (Node 26, TypeScript run natively, SQLite). Also the hosted demo container. See [engine/README.md](engine/README.md). |
| `web/` | The landing page and the app (Next.js). See [web/README.md](web/README.md). |
| `docs/design.md` | Payment states, the never-pay-twice rules, the CKB registry format, and the demo network. |

## Run it locally

You need Node 26+ and Fiber nodes (fnn v0.10.1) on CKB testnet: a business node, one node per owner, and optionally a customer node. The quickest route is the hosted demo container (`engine/Dockerfile`), which starts five nodes, funds them from the testnet faucet, opens the channels and publishes the split on its own.

```sh
# engine
cd engine
npm ci
npm test
ADMIN_KEY_FILE=/path/to/registry.key DEMO_CUSTOMER_RPC=http://127.0.0.1:8227 npm start   # API on :8787

# web
cd ../web
npm ci
NEXT_PUBLIC_ENGINE_URL=http://127.0.0.1:8787 npm run dev   # http://localhost:3000
```

## Roadmap

- **Lightning in and out.** Customers pay from any Lightning wallet and owners cash out to theirs, through Fiber's Cross-Chain Hub (CCH), which swaps Lightning payments for wrapped BTC on Fiber.
- **Stablecoin splits.** Split in a USD stablecoin channel (for example USDI on mainnet) so owners' balances don't move with the CKB price. The engine already works in base units; channels and invoices need the UDT type script.
- **Owner-controlled changes.** Require the owners' signatures (CKB multisig) to change the split, instead of one admin key.
- **Owners' own wallets.** Owners receive with a Fiber wallet they control, rather than a node we run.

## Tests

```sh
cd engine && npm test     # split maths, engine states and recovery, registry encoding, rate limits
cd web && npm run lint && npm run build
```
