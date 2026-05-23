# Decentralized Student Management System (DSMS)

A hybrid **Web2 / Web3** application that manages the complete student
lifecycle in a relational database while anchoring every degree certificate
to an immutable, publicly verifiable **blockchain registry**.

Built for Maharshi Dayanand University as a demonstration of a legacy management
system that genuinely serves the purpose of blockchain — not a thin wrapper
around a pre-built tool.

---

## What it does

| # | Capability | Where |
|---|------------|-------|
| 1 | Secure admin login + dashboard | `/login`, `/dashboard` |
| 2 | Full student lifecycle records (admissions, attendance, grades) | `/students` |
| 3 | Degree certificate generation + on-chain notarization | `/degrees` |
| 4 | Public degree verification (anyone, no login) | `/verify` |
| 5 | Bulk CSV import with batched blockchain issuance | `/bulk-upload` |
| 6 | Transparency ledger + immutable audit log | `/transparency`, `/audit-log` |
| + | **AI** — student dropout-risk prediction (logistic regression) | `/ai-insights` |
| + | **OCR** — auto-fill the student form from scanned documents | `/students/new` |

## Tech stack

- **Frontend / API** — Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui
- **Database** — Prisma ORM + SQLite (PostgreSQL-compatible schema)
- **Blockchain** — Solidity `^0.8.24` smart contract, Hardhat, ethers v6; local node or Polygon Amoy
- **Auth** — JWT sessions (`jose`) in httpOnly cookies, `bcryptjs` password hashing
- **AI** — a from-scratch logistic-regression classifier in pure TypeScript
- **OCR** — Tesseract.js (in-browser)
- **Documents** — `pdf-lib` (degree PDF generation), `papaparse` (CSV)

## Architecture

A single Next.js application provides the admin portal, the public
verification portal, and all REST API routes. An isolated Hardhat project
holds the smart contract. Degree certificates are SHA-256 hashed; only the
**hash** is stored on-chain — the document itself never leaves the
institution. Verification recomputes the hash in the visitor's browser and
checks it against the chain, so altering even one byte fails verification.

```
sms/
├── contracts/            Hardhat project — DSMSRegistry.sol, tests, deploy
├── prisma/               schema.prisma, seed.ts
├── src/
│   ├── app/              pages (admin + public) and API routes
│   ├── components/       UI components
│   ├── lib/              db, auth, blockchain, hash, pdf, ocr, csv
│   └── lib/ml/           the logistic-regression risk model
└── docs/                 project documentation
```

---

## Prerequisites

- **Node.js 20+** (developed on Node 22)
- **npm 10+**
- A modern browser. MetaMask is optional (the app signs blockchain
  transactions server-side by default).

## Quick start (local demo)

```bash
# 1. Install dependencies (app + smart-contract project)
npm install
npm run contracts:install

# 2. Create the environment file (defaults work for the local demo)
cp .env.example .env          # Windows: copy .env.example .env

# 3. Set up the database
npm run db:migrate            # create the SQLite database + tables
npm run db:seed               # load the demo admin + 18 students

# 4. Start the local blockchain  — Terminal A (leave running)
npm run chain

# 5. Deploy the smart contract   — Terminal B (run once)
npm run chain:deploy

# 6. Start the application       — Terminal B
npm run dev
```

Open **http://localhost:3000**.

> The first contract deployed on a fresh Hardhat node always gets the
> address `0x5FbDB2315678afecb367f032d93F642f64180aa3`, which is already
> set in `.env.example` — so no manual configuration is needed locally.

### Default administrator

| Email | Password |
|-------|----------|
| `admin@mdu.ac.in` | `Admin@12345` |

## Demo walkthrough

1. **Landing page** (`/`) — overview and entry points.
2. **Sign in** at `/login` with the credentials above.
3. **Dashboard** — student totals, AI risk distribution, blockchain activity.
4. **Students** — browse, search, open a profile, add/edit academic records;
   the AI risk score updates automatically.
5. **Add a student** (`/students/new`) — optionally scan a document with OCR
   to auto-fill the form.
6. **Issue a degree** — open a graduated student → *Generate Degree
   Certificate* → *Issue to Blockchain*.
7. **Verify it** — download the generated PDF, open `/verify` (in a private
   window — no login needed), drop the PDF in → **Verified ✅**. Edit the
   file and it returns **Not Found ❌**.
8. **Bulk import** (`/bulk-upload`) — download the CSV template, upload it;
   graduates are notarized on-chain in a single batched transaction.
9. **AI Insights** (`/ai-insights`) — model metrics, feature importance, and
   an explainable risk breakdown per student.
10. **Transparency** (`/transparency`) and **Audit Log** (`/audit-log`).

---

## Deploying the contract to Polygon Amoy

1. Create a wallet and fund it with test POL from a faucet
   (e.g. https://faucet.polygon.technology — select Amoy).
2. In `contracts/`, create a `.env` with:
   ```
   AMOY_RPC_URL="https://rpc-amoy.polygon.technology"
   PRIVATE_KEY="0xYOUR_FUNDED_TESTNET_PRIVATE_KEY"
   ```
3. Deploy: `cd contracts && npx hardhat run scripts/deploy.js --network amoy`
4. In the project root `.env`, switch to Amoy:
   ```
   RPC_URL / NEXT_PUBLIC_RPC_URL   = https://rpc-amoy.polygon.technology
   CHAIN_ID / NEXT_PUBLIC_CHAIN_ID = 80002
   ADMIN_PRIVATE_KEY               = your funded wallet key
   CONTRACT_ADDRESS / NEXT_PUBLIC_CONTRACT_ADDRESS = the deployed address
   NEXT_PUBLIC_EXPLORER_URL        = https://amoy.polygonscan.com
   ```
5. Restart `npm run dev`. Transactions now appear on Polygonscan.

## Deploying the web app (Vercel)

The app is Vercel-ready. Because SQLite is file-based, a deployed instance
needs a hosted database — the simplest drop-in is **Turso** (SQLite-compatible):

1. Push the repository to GitHub and import it into Vercel.
2. Create a Turso database and use its URL for `DATABASE_URL`.
3. Set every variable from `.env.example` in the Vercel project settings,
   pointing the blockchain variables at Polygon Amoy.
4. Add `prisma generate && prisma migrate deploy` to the build step.

See `docs/PROJECT_DOCUMENTATION.md` for the full technical write-up.

## npm scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start the Next.js app |
| `npm run build` | Production build |
| `npm run chain` | Start the local Hardhat blockchain node |
| `npm run chain:deploy` | Deploy the contract to the local node |
| `npm run contracts:test` | Run the smart-contract test suite |
| `npm run db:migrate` | Apply database migrations |
| `npm run db:seed` | Seed the demo data |
| `npm run db:reset` | Reset and re-seed the database |
| `npm run db:studio` | Open Prisma Studio (database browser) |

## Notes

- The local Hardhat node holds chain state in memory — restarting it clears
  all on-chain credentials; re-run `npm run chain:deploy` afterwards.
- OCR downloads its language model from a CDN on first use (needs internet
  once, then cached by the browser).
- Blockchain transactions are signed server-side with a configured key;
  MetaMask can additionally be connected in the admin console.
