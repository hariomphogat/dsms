# Vercel Deployment Guide

Deploy the **Decentralized Student Management System (DSMS)** to a public
URL. The deployment uses three free services:

| Component | Service | Why |
|-----------|---------|-----|
| Web app | **Vercel** | Native Next.js hosting, zero-config |
| Database | **Turso** (libSQL / SQLite-compatible) | The schema is plain SQLite; Turso runs it serverlessly |
| Blockchain | **Polygon Amoy** (testnet) | Public EVM with free test POL |

End-to-end this takes about **30–45 minutes**. None of these services
require a credit card on the free tier.

---

## 0 · Prerequisites

- A GitHub account; the project pushed to a GitHub repo.
- A MetaMask wallet (we only need one private key — never share it).
- Accounts on **Vercel** (https://vercel.com) and **Turso**
  (https://turso.tech).

---

## 1 · Deploy the smart contract to Polygon Amoy

### 1.1 Get a funded testnet wallet

1. Create a fresh wallet in MetaMask (use a throw-away account — its
   private key will live in environment variables).
2. Note the wallet **address** and **private key** (`Account details →
   Show private key`).
3. Visit https://faucet.polygon.technology, select **Amoy**, paste the
   address, request test POL. You need only ~0.5 POL.

### 1.2 Configure and deploy

In `contracts/`, create a `.env` file:

```
AMOY_RPC_URL="https://rpc-amoy.polygon.technology"
PRIVATE_KEY="0xYOUR_FUNDED_WALLET_PRIVATE_KEY"
```

From the project root:

```bash
cd contracts
npx hardhat run scripts/deploy.js --network amoy
```

The script prints two values you need to keep:

```
DSMSRegistry deployed to: 0xABC123…
Deployment block: 14572301
```

Save both. They become `CONTRACT_ADDRESS` and `CONTRACT_DEPLOY_BLOCK` in
the Vercel environment.

> Set `CONTRACT_DEPLOY_BLOCK` correctly — without it the transparency
> feed tries to scan from block 0, which Amoy's public RPC rejects for
> large block ranges.

---

## 2 · Create the Turso database

1. Install the Turso CLI (one-time): https://docs.turso.tech/cli/installation.
2. Sign in and create a database:

```bash
turso auth signup        # or: turso auth login
turso db create dsms
turso db show dsms       # copy the libsql:// URL
turso db tokens create dsms   # copy the auth token
```

You now have two values:

- `TURSO_DATABASE_URL` = `libsql://dsms-<your-account>.turso.io`
- `TURSO_AUTH_TOKEN` = the long token string

The Prisma + Turso adapter combines them into a single `DATABASE_URL`
in this format:

```
DATABASE_URL="libsql://dsms-<your-account>.turso.io?authToken=<token>"
```

---

## 3 · Wire Prisma to libSQL

The local app uses plain SQLite. Production needs the libSQL driver.
Install the adapter and update the Prisma client.

```bash
npm install @prisma/adapter-libsql @libsql/client
```

Add to `prisma/schema.prisma` the preview feature, then regenerate:

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["driverAdapters"]
}
```

Update `src/lib/db.ts` to use the adapter **only when `TURSO_DATABASE_URL`
is set** (so local SQLite still works):

```ts
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { createClient } from "@libsql/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrisma(): PrismaClient {
  const tursoUrl = process.env.TURSO_DATABASE_URL;
  if (tursoUrl) {
    const libsql = createClient({
      url: tursoUrl,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
    const adapter = new PrismaLibSQL(libsql);
    return new PrismaClient({ adapter });
  }
  return new PrismaClient();
}

export const prisma = globalForPrisma.prisma ?? createPrisma();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

Commit and push.

> If you'd rather not change the code, you can also deploy to Vercel as a
> Node server (not edge) and use a **Vercel Postgres** / **Neon** database
> by changing the Prisma `provider` to `"postgresql"` and re-running
> `prisma migrate dev`. Turso is the lowest-friction path because it
> keeps the existing SQLite schema unchanged.

---

## 4 · Push the schema to Turso

From your laptop, point Prisma at Turso and apply the existing migrations:

```bash
DATABASE_URL="libsql://…?authToken=…" npx prisma migrate deploy
DATABASE_URL="libsql://…?authToken=…" npx prisma db seed   # optional demo data
```

On Windows PowerShell:

```powershell
$env:DATABASE_URL="libsql://…?authToken=…"
npx prisma migrate deploy
npx prisma db seed
```

---

## 5 · Configure Vercel

1. Vercel dashboard → **Add New → Project** → import your GitHub repo.
2. Framework preset: **Next.js** (auto-detected).
3. **Build Command**: leave default (`next build`).
4. **Install Command**: leave default (`npm install`) — the project's
   `postinstall` already runs `prisma generate`.
5. Open **Settings → Environment Variables** and add every variable from
   `.env.example`. The production values are:

   | Variable | Production value |
   |---|---|
   | `DATABASE_URL` | `libsql://…?authToken=…` (from Turso) |
   | `JWT_SECRET` | a fresh `node -e "…randomBytes(48)…"` string |
   | `RPC_URL` | `https://rpc-amoy.polygon.technology` |
   | `CHAIN_ID` | `80002` |
   | `CONTRACT_ADDRESS` | the Amoy deployment address |
   | `CONTRACT_DEPLOY_BLOCK` | the block number printed during deploy |
   | `ADMIN_PRIVATE_KEY` | the same funded wallet key |
   | `NEXT_PUBLIC_RPC_URL` | `https://rpc-amoy.polygon.technology` |
   | `NEXT_PUBLIC_CHAIN_ID` | `80002` |
   | `NEXT_PUBLIC_CONTRACT_ADDRESS` | the Amoy deployment address |
   | `NEXT_PUBLIC_EXPLORER_URL` | `https://amoy.polygonscan.com` |
   | `NEXT_PUBLIC_UNIVERSITY_NAME` | `Maharshi Dayanand University` |

6. Click **Deploy**.

After ~1 minute Vercel shows your live URL (e.g.
`https://dsms-yourname.vercel.app`).

---

## 6 · Smoke-test the deployed app

Open the live URL and:

1. Visit `/login`, sign in with `admin@mdu.ac.in` / `Admin@12345`.
2. Open the **Dashboard** — students and risk distribution should match
   what you seeded.
3. Open a **graduated** student → **Generate Degree Certificate** →
   **Issue to Blockchain**. The transaction appears on Polygonscan
   (`https://amoy.polygonscan.com/tx/<hash>`).
4. Download the generated PDF.
5. In an **incognito window** (no login), open `/verify`, drop the PDF
   in → **Verified ✅**. Edit one byte of the PDF and drop the modified
   copy → **Not Found ❌**.

---

## 7 · Maintenance

- **Rotate credentials** — generate a new `JWT_SECRET` and a new
  `ADMIN_PRIVATE_KEY` periodically. Replace them in Vercel env vars and
  redeploy.
- **Schema changes** — locally `npx prisma migrate dev --name <change>`,
  push to GitHub, then `DATABASE_URL=… npx prisma migrate deploy` against
  Turso before the next Vercel deploy goes out.
- **Out of test POL** — re-request from the faucet.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `/api/stats` returns 502 | Wrong `RPC_URL` or Amoy RPC blocking range queries | Confirm `CONTRACT_DEPLOY_BLOCK` is set and the RPC URL works in a browser |
| Verification always returns "Not Found" | `CONTRACT_ADDRESS` env mismatched between server and client | Ensure both `CONTRACT_ADDRESS` and `NEXT_PUBLIC_CONTRACT_ADDRESS` point to the **same** address |
| Login works locally but not on Vercel | `DATABASE_URL` not set / migrations not applied | Re-run `prisma migrate deploy` against the Turso URL |
| Build fails with a Prisma error | Stale generated client | `npm install` triggers `prisma generate` via the postinstall hook — confirm Vercel ran it |
| Tx hash but Polygonscan 404 | Wrong network env var | Make sure `NEXT_PUBLIC_EXPLORER_URL` matches the chain (Amoy) |
