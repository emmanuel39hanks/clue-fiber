# Clue

**Own it together. Get paid together.** Clue keeps a clear record of who owns what, and pays every owner their share the moment money comes in: rent from a building you co-own, sales from a shop with partners, bookings for a band. Payments travel over Fiber Network in under a second, and the agreed split is a cell on CKB that every owner can check.

![Clue landing page](docs/images/landing.png)

|  |  |
|---|---|
| **Live app** | https://www.useclue.com (CKB testnet) |
| **Try it without a wallet** | https://www.useclue.com/app/b/demo ("Maple Court", a building with three owners) |
| **API health** | https://clue-backend-production-8b1b956c.up.railway.app/api/health |
| **Built for** | Fiber Network "Show Me the Use Case" product hackathon |
| **Network** | Fiber v0.10.1 and CKB **testnet**. No real money moves. |

## In 30 seconds

- **Problem.** When several people own something together (an apartment building, a family business, a band, a creator team), the money usually arrives in one place and one person has to pass it on. Who owns what lives in a spreadsheet or someone's head, and owners wait days or weeks for their share. Paying every owner on every payment by bank transfer or on-chain costs too much or arrives too late.
- **Product.** The owner who manages the property or business connects a CKB wallet, adds the owners and their shares, and creates payment requests (for example "Unit 2A, December rent"). Each payment is split and sent to every owner at once.
- **Why Fiber.** Splitting every payment between several owners only works if each share is an instant, near-zero-fee payment. Fiber's payment channels make that practical.
- **Why CKB.** The agreed split lives on chain as a Type ID cell. Only the business's wallet can change it, every owner can read it, and every past version stays in the chain's history.
- **Proof it works.** The hosted app takes real Fiber testnet payments today. On testnet, from "customer paid" to "last owner paid" takes about 0.2 to 0.5 seconds (see [Measured results](#measured-results)).

## For judges: where to look

| Criterion | Where it is addressed |
|---|---|
| Functional completeness | The full loop works on the hosted app: wallet sign-in → create business → publish split on CKB → payment request → Fiber payment → owners paid. See [What is real](#what-is-real-and-what-is-a-stand-in) and [Verification](#verification). |
| User flow and experience | Console in [Screenshots](#screenshots); onboarding in three steps; every empty, loading and error state has plain wording. |
| Relevance to Fiber and CKB | Fiber: invoices, keysend to each owner, channels per owner. CKB: the split is a Type ID cell, signed by the user's own wallet. [Why Fiber and CKB](#why-fiber-and-ckb). |
| Technical soundness | Payment-safety rules (never pay twice, uncertain sends held for a human), signature-verified sign-in, forged-split protection. [docs/design.md](docs/design.md). 25 automated tests. |
| User friendliness | One-click public demo, wallet pop-up sign-in (JoyID works with a passkey), plain-language status for every payment. |
| Market viability | [Product](#product-market-and-business-model) section below. |
| Documentation quality | This README, [docs/design.md](docs/design.md), [engine/README.md](engine/README.md), [web/README.md](web/README.md). |
| Practical usefulness | Replaces month-end spreadsheet payouts for any multi-owner business that takes frequent payments. |
| Potential for further development | [Roadmap](#roadmap): Lightning in and out, stablecoin splits, owner co-signing, businesses running their own node. |

## How it works

```mermaid
sequenceDiagram
    autonumber
    participant W as Business wallet (CKB)
    participant C as CKB testnet
    participant A as Clue API and engine
    participant N as Fiber node
    participant P as Payer
    participant O as Owners

    W->>A: Sign in (signed one-time message)
    W->>C: Publish split as a Type ID cell
    C-->>A: Engine reads the committed cell
    A->>N: New payment request: create Fiber invoice
    P->>N: Tenant or customer pays the invoice over Fiber
    A->>N: Sees it paid, splits it by the CKB cell
    N->>O: One Fiber payment per owner (keysend)
    A-->>W: Live status: paid / held / needs attention
```

1. **Sign in.** The server issues a one-time message; the wallet signs it; the server verifies the signature and issues a 24-hour session for that wallet.
2. **Set up.** The user names the business and adds owners (name, share, CKB address, optional Fiber node key). The wallet builds and signs the transaction that creates the split cell.
3. **Take payments.** Each payment request is a Fiber invoice with a QR code. When it is paid, the engine splits the amount by the shares (rounding remainders go to the largest owner, so shares always add up) and sends each owner their share. (In the code and API this is called a *sale*; the app says *payment*.)
4. **Owners without a Fiber node yet** have their share **held** on the business node and sent automatically once their node key is added in the next split version.
5. **Changing the split** publishes the next version from the wallet. Each payment records the version it was split with.

## Screenshots

| | |
|---|---|
| ![Landing](docs/images/landing.png) **Landing page** (the same picture as above, at full size) | ![Dashboard](docs/images/dashboard.png) **Dashboard** for Maple Court |
| ![Payments](docs/images/sales.png) **Payments**: create a payment request, watch each owner paid | ![Split](docs/images/split.png) **Split**: the cell on CKB and the editor |
| ![Owners](docs/images/owners.png) **Owners** | ![Activity](docs/images/activity.png) **Activity**: every payout as it settles |
| ![Connect](docs/images/connect.png) **Connect a wallet or open the demo** | ![Onboarding](docs/images/onboarding.png) **Create a business** (3 steps) |

## What is real and what is a stand-in

Everything runs on **CKB testnet and Fiber testnet** with testnet CKB.

| Part | Status |
|---|---|
| Wallet sign-in with CCC (JoyID, MetaMask, UniSat and more), signature verified server-side | Real |
| Businesses and owners created by users; the split published from the user's own wallet as a CKB cell | Real, on CKB testnet |
| Fiber payments: invoice, payment, one keysend per owner | Real, on Fiber testnet (fnn v0.10.1) |
| Payment states, retries, held shares, never-pay-twice rules | Real, covered by tests |
| The Fiber node that takes every business's payments | Run by Clue during the beta (one shared node). A business running its own node is on the roadmap. |
| "Pay as test customer" button | **Testing aid.** A Fiber node we run plays the tenant and pays the request. Any Fiber wallet can pay it instead. |
| Demo business "Maple Court" | **Public demo.** Its three owners are Fiber nodes we run, so anyone can try a full split without a wallet. |
| Funding the demo | **Demo upkeep.** A script moves test funds from the demo owners back to the test customer so the demo never runs dry. |
| Bitcoin Lightning in and out | **Not built** (roadmap). |
| Real money, fiat on and off ramps, stablecoins | **Not built** (roadmap). |

## Why Fiber and CKB

- **Fiber** turns each owner's share into a payment over an open channel: instant, near-zero fee, repeatable thousands of times a day. On-chain, every share would cost a fee and a block wait. By bank transfer, each would cost more than the share.
- **CKB** holds the agreement. The split is a cell with a **Type ID** type script: only one live cell exists per business, only the creating wallet can replace it, and replacing it keeps the full history. The engine pins the type ID, so a forged look-alike cell is ignored. This was tested on testnet: a planted "version 999" cell that paid everything to an attacker was ignored.

## Product, market and business model

- **Who.** Anything owned by two or more people that receives money regularly: family-owned or jointly bought property, small landlords with partners, friends who run a business together, bands and creator teams. Not single-owner businesses, and not large companies with payroll.
- **Today.** Spreadsheets and monthly bank transfers. Card processors can split payouts on marketplaces, but on a schedule, and they need a platform account. On-chain splitter contracts cost a fee and a claim per payout.
- **Revenue.** A small fee per split or a flat monthly fee per business (to be tested; no pricing is live). Channel liquidity is the main cost.
- **Go to market.** Start with small co-owned rental properties and partner-run businesses, where one person already collects the money and passes it on; onboarding is "connect a wallet, add your owners".
- **Risks.** Revenue sharing can count as profit distribution, and tax and partnership rules vary by country. In this beta, customer payments land on a Fiber node that Clue runs and are forwarded to the owners within a second. Holding funds, even briefly, could count as money transmission in some countries, which is why running your own node is on the roadmap and why production use would need regulatory review in each market.

## Measured results

From our testnet runs (not a benchmark):

| What | Result |
|---|---|
| Local nodes: customer pays → all three owners paid | 0.26 s |
| Hosted demo, median over recent payments: invoice paid → last owner paid | 0.42 s |
| Hosted end to end, from an outside client including polling over the internet | 1.8 s |
| Through the UI: click "Pay as test customer" → every owner shown as paid | about 2.3 s |

## Verification

- **25 automated tests** (`cd engine && npm test`): split maths, payment states and recovery, wallet sign-in with real CCC signatures, business ownership and access, rate limits, registry encoding.
- **Hosted end-to-end run with a fresh wallet key** (the same registry code the browser uses): sign in → create a business → publish the split cell from the wallet → committed on CKB → payment of 10 CKB → the owner with a Fiber node was paid 6 CKB, and the owner without one had 4 CKB **held**.
- **Forged-split attack tested** on CKB testnet and ignored.
- **Not covered by automation:** the wallet pop-ups themselves (JoyID, MetaMask). Those need a person; the flow behind them is covered by the run above.

## Repository layout

```
clue/
├── README.md                 You are here
├── docs/
│   ├── design.md             Payment states, safety rules, registry format, demo network
│   └── images/               Screenshots used above
├── engine/                   Backend: split engine and API (Node 26, TypeScript run natively)
│   ├── src/
│   │   ├── main.ts           Wiring and startup
│   │   ├── server.ts         HTTP API (sign-in, businesses, payments, live events)
│   │   ├── engine.ts         Watches the Fiber node, splits paid payments, pays owners
│   │   ├── split.ts          Pure split maths and validation
│   │   ├── store.ts          SQLite: businesses, payments, shares, split versions
│   │   ├── fiber.ts          Fiber JSON-RPC client
│   │   ├── ckb.ts            Split cell on CKB: read, create, replace
│   │   ├── auth.ts           Wallet sign-in challenges, signatures, sessions
│   │   ├── ratelimit.ts      Rate limits
│   │   └── amount.ts         CKB amount parsing and formatting
│   ├── test/                 25 tests (node:test)
│   ├── scripts/              demo-network.ts (hosted demo setup), publish-ownership.ts (operator tool)
│   ├── deploy/start.sh       Container entrypoint: five Fiber nodes plus the engine
│   └── Dockerfile            Checksum-verified fnn v0.10.1 and the engine
└── web/                      Frontend (Next.js 16, React 19, Tailwind 4)
    ├── app/
    │   ├── page.tsx          Landing page (composes components/landing/*)
    │   ├── icon.svg, apple-icon.tsx, manifest.ts, sitemap.ts, robots.ts, opengraph-image.tsx   Branding and SEO
    │   └── app/              Console: /app, /app/new, /app/b/[businessId]/{sales,owners,split,activity}
    ├── components/
    │   ├── landing/          Hero, payment card, how it works, story, video band, live payments, trust, FAQ
    │   └── app/              Console UI: shell, wallet and business providers, forms, chart
    └── lib/                  engine.ts (API client), registry.ts (builds the CKB split transactions), assets.ts (media URLs), site.ts (SEO), derive.ts, format.ts
```

Each folder has its own README with details: [engine/README.md](engine/README.md), [web/README.md](web/README.md).

## Run it locally

You need Node 26 or later.

```sh
# Backend: tests
cd engine && npm ci && npm test

# Frontend
cd ../web && npm ci
NEXT_PUBLIC_ENGINE_URL=https://clue-backend-production-8b1b956c.up.railway.app npm run dev   # http://localhost:3000
```

To run your own backend you need Fiber nodes (fnn v0.10.1) on testnet. The simplest route is the container in `engine/`, which starts five nodes, funds them from the testnet faucet, opens the channels and publishes the demo split by itself. See [engine/README.md](engine/README.md).

## Deployment

| Part | Where |
|---|---|
| Frontend | Vercel, served at www.useclue.com |
| Media (hero texture, property video in 1080p and 1440p, poster) | Vercel Blob store `clue-media`; URLs in `web/lib/assets.ts`. Video credit: Pexels. |
| Backend (engine, API, Fiber nodes) | Railway, one container with a persistent volume |
| Keys | Generated on first boot inside the volume and never printed or committed |

## Security notes

- Sign-in uses a one-time message and a verified signature; sessions are signed with a server secret.
- Only the wallet that created a business can create its payment requests, retry its shares or publish its split.
- The split cell is protected by a Type ID type script and pinned by the engine, so look-alike cells are ignored.
- A payment that may or may not have been sent (for example a dropped connection mid-request) is never retried automatically. It is held for a person to check, so nobody is paid twice.
- Every POST must be JSON, so plain cross-site form posts are refused. Public endpoints are rate limited, and payments are capped on testnet.

## Roadmap

1. **Lightning in and out** through Fiber's Cross-Chain Hub: customers pay from any Lightning wallet; owners cash out to theirs.
2. **Stablecoin splits** so owners' balances do not move with the CKB price.
3. **Owner co-signing** (CKB multisig) to change a split, instead of one wallet.
4. **Businesses run their own Fiber node**, so Clue never sits in the payment path.
5. **Owners' own Fiber wallets** in place of nodes we run for the demo.

## License

The source is shared with the hackathon judges. No open-source license has been chosen yet.
