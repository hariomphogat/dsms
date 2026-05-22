# Decentralized Student Management System (DSMS) — Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans / subagent-driven-development to implement task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A hybrid Web2/Web3 application that manages the full student lifecycle in a local relational database and notarizes degree certificates as immutable, publicly verifiable hashes on a blockchain.

**Architecture:** A single Next.js 15 (App Router) application provides the admin portal, public verification portal, REST API routes, the TypeScript ML risk model, and OCR. An isolated Hardhat project holds the Solidity smart contract. The app talks to a local Hardhat node by default; the same code targets Polygon Amoy via environment variables. Prisma + SQLite is the legacy relational store.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind + shadcn/ui, Prisma + SQLite, ethers v6, Hardhat (Solidity ^0.8.24), `jose` (JWT), `bcryptjs`, `papaparse` (CSV), `pdf-lib` (degree PDF generation), `tesseract.js` (OCR), `recharts` (charts). Custom logistic-regression ML in pure TypeScript.

---

## 1. Prerequisites & Versions

- Node 22.18 (installed), npm 10.9 (installed), git 2.51 (installed).
- All dependencies are free and open source. The local build requires **no external accounts**.
- Windows-safe choices: `bcryptjs` (pure JS, no native build), `jose` (edge-runtime compatible).

## 2. File Structure

```
sms/
├── contracts/                       # Isolated Hardhat project (own package.json)
│   ├── contracts/DSMSRegistry.sol
│   ├── test/DSMSRegistry.test.js
│   ├── scripts/deploy.js
│   ├── hardhat.config.js
│   └── package.json
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── public/uploads/degrees/          # generated/uploaded degree PDFs
├── src/
│   ├── middleware.ts                # protects /dashboard, /students, /degrees, /bulk-upload, /audit-log, /ai-insights
│   ├── app/
│   │   ├── layout.tsx, globals.css
│   │   ├── page.tsx                 # public landing
│   │   ├── verify/page.tsx          # public verification portal
│   │   ├── transparency/page.tsx    # public recent-issuances feed
│   │   ├── login/page.tsx
│   │   ├── (admin)/layout.tsx       # admin shell with sidebar
│   │   ├── (admin)/dashboard/page.tsx
│   │   ├── (admin)/students/page.tsx
│   │   ├── (admin)/students/new/page.tsx
│   │   ├── (admin)/students/[id]/page.tsx
│   │   ├── (admin)/students/[id]/edit/page.tsx
│   │   ├── (admin)/degrees/page.tsx
│   │   ├── (admin)/bulk-upload/page.tsx
│   │   ├── (admin)/audit-log/page.tsx
│   │   ├── (admin)/ai-insights/page.tsx
│   │   └── api/
│   │       ├── auth/{login,logout,me}/route.ts
│   │       ├── students/route.ts            # GET list, POST create
│   │       ├── students/[id]/route.ts       # GET, PUT, DELETE
│   │       ├── academic-records/route.ts    # POST
│   │       ├── academic-records/[id]/route.ts  # PUT, DELETE
│   │       ├── degrees/route.ts             # GET list, POST upload
│   │       ├── degrees/generate/route.ts    # generate degree PDF for a student
│   │       ├── degrees/[id]/issue/route.ts  # notarize single degree on chain
│   │       ├── verify/route.ts              # public verification (POST hash)
│   │       ├── bulk-upload/route.ts         # CSV batch import + batch issue
│   │       ├── ocr/route.ts                 # (optional server fallback)
│   │       ├── ai/retrain/route.ts          # retrain risk model
│   │       ├── ai/model/route.ts            # model metrics
│   │       ├── audit/route.ts               # audit log feed
│   │       ├── transparency/route.ts        # on-chain CredentialIssued events
│   │       └── stats/route.ts               # dashboard stats
│   ├── components/
│   │   ├── ui/                              # shadcn components
│   │   ├── admin/{sidebar,stat-card,risk-badge,blockchain-status}.tsx
│   │   ├── verify/file-drop-zone.tsx
│   │   ├── students/{student-form,academic-record-form}.tsx
│   │   ├── degrees/{issue-button,metamask-connect}.tsx
│   │   └── bulk-upload/csv-uploader.tsx
│   ├── lib/
│   │   ├── db.ts                            # Prisma singleton
│   │   ├── auth.ts                          # hashing, JWT, session
│   │   ├── blockchain.ts                    # ethers server-side
│   │   ├── web3-client.ts                   # MetaMask (client)
│   │   ├── hash.ts                          # SHA-256 (server + browser)
│   │   ├── audit.ts                         # audit-log writer
│   │   ├── pdf.ts                           # degree PDF generation
│   │   ├── ocr.ts                           # Tesseract.js wrapper
│   │   ├── csv.ts                           # CSV parse/validate
│   │   ├── abi/DSMSRegistry.json            # compiled ABI (copied from contracts)
│   │   └── ml/{logistic-regression,features,risk-model}.ts
│   └── types/index.ts
├── .env  /  .env.example
├── README.md
└── package.json
```

## 3. Environment Variables (`.env`)

```
DATABASE_URL="file:./prisma/dev.db"
JWT_SECRET="<generated 32-byte hex>"
# Blockchain — local Hardhat node defaults
RPC_URL="http://127.0.0.1:8545"
CHAIN_ID="31337"
CONTRACT_ADDRESS="<filled after local deploy>"
ADMIN_PRIVATE_KEY="0xac0974bec39a17e36ba4a6b4d2238f943d6a4c00d57e7e8f5e5d3a4f3f3a4f3f"  # Hardhat account #0 (local only)
NEXT_PUBLIC_RPC_URL="http://127.0.0.1:8545"
NEXT_PUBLIC_CHAIN_ID="31337"
NEXT_PUBLIC_CONTRACT_ADDRESS="<filled after local deploy>"
NEXT_PUBLIC_UNIVERSITY_NAME="Hochschule RheinMain"
```
For Amoy: set `RPC_URL`/`NEXT_PUBLIC_RPC_URL` to an Amoy RPC, `CHAIN_ID`/`NEXT_PUBLIC_CHAIN_ID=80002`, `ADMIN_PRIVATE_KEY` to a funded wallet key, redeploy, update `CONTRACT_ADDRESS`.

## 4. Data Model (`prisma/schema.prisma`)

`User` (admins), `Student`, `AcademicRecord`, `Degree`, `AuditLog`. SQLite provider, `cuid()` IDs, JSON stored as String, status/band/role as String constants. Full schema written in Task 0.3. Cascade deletes from `Student` to `AcademicRecord` and `Degree`.

## 5. Smart Contract (`contracts/contracts/DSMSRegistry.sol`)

`DSMSRegistry` — `universityAdmin`, `totalCredentials`, `mapping(bytes32 => Credential{timestamp, studentId, issuer, isValid})`. Functions: `issueCredential`, `batchIssueCredentials`, `verifyCredential` (view). `onlyAdmin` modifier. Events `CredentialIssued(bytes32 indexed, string, address indexed, uint256)` and `BatchCredentialIssued(uint256, address indexed, uint256)`. Reverts on duplicate hash and array-length mismatch.

---

## Phase 0 — Scaffold, Database, Smart Contract

**Task 0.1 — Initialise project & git**
- `npx create-next-app@latest` in place: TypeScript, Tailwind, App Router, src dir, import alias `@/*`, no Turbopack flag dependency.
- `git init`; add `.gitignore` entries for `.env`, `dev.db`, `node_modules`, `public/uploads`, `contracts/node_modules`, `contracts/artifacts`, `contracts/cache`.
- Install deps: `prisma @prisma/client ethers jose bcryptjs papaparse pdf-lib tesseract.js recharts clsx tailwind-merge lucide-react zod date-fns`.
- `npx shadcn@latest init`; add components: button, card, input, label, table, dialog, badge, sonner (toast), tabs, select, dropdown-menu, separator, sheet, avatar, progress, alert, textarea, skeleton.
- **Verify:** `npm run dev` serves the default page; `git status` clean of ignored files. Commit.

**Task 0.2 — Smart contract project**
- Create `contracts/` with its own `package.json`; install `hardhat @nomicfoundation/hardhat-toolbox dotenv`.
- `hardhat.config.js`: solidity 0.8.24; networks `localhost` (chainId 31337) and `amoy` (url `process.env.AMOY_RPC_URL`, accounts `[process.env.PRIVATE_KEY]`, chainId 80002).
- Write `DSMSRegistry.sol` per section 5.
- **Verify:** `npx hardhat compile` succeeds. Commit.

**Task 0.3 — Contract tests (TDD)**
- `test/DSMSRegistry.test.js`: deploy; issue a credential; `verifyCredential` returns valid+correct data; duplicate hash reverts "Credential already exists"; non-admin issue reverts "Unauthorized"; `batchIssueCredentials` issues N, skips duplicates, reverts on length mismatch; `totalCredentials` increments.
- **Verify:** `npx hardhat test` — all green. Commit.

**Task 0.4 — Prisma schema, migration, ABI export**
- Write `prisma/schema.prisma` (section 4 model). `npx prisma migrate dev --name init`.
- Copy compiled ABI from `contracts/artifacts/.../DSMSRegistry.json` to `src/lib/abi/DSMSRegistry.json` (abi array only).
- `src/lib/db.ts`: Prisma client singleton (global cache in dev).
- **Verify:** `npx prisma studio` opens; tables exist. Commit.

**Task 0.5 — Seed data**
- `prisma/seed.ts`: 1 admin (`admin@hs-rm.de` / `Admin@12345`, bcryptjs hash); ~18 students across 3 programs with varied enrollment dates; 1–4 `AcademicRecord` rows each with realistic attendance/score spreads (some clearly at-risk: low attendance, declining trend); mark ~5 as `GRADUATED`.
- Wire `package.json` `prisma.seed` → `tsx prisma/seed.ts`; run `npx prisma db seed`.
- **Verify:** Studio shows seeded rows. Commit.

**Phase 0 acceptance:** App scaffolds and runs; contract compiles and all contract tests pass; database migrated and seeded.

---

## Phase 1 — Authentication, Admin Shell, Student/Academic CRUD

**Task 1.1 — Auth library**
- `src/lib/auth.ts`: `hashPassword`, `verifyPassword` (bcryptjs); `createToken`/`verifyToken` (jose HS256, `JWT_SECRET`); `setSessionCookie`/`clearSessionCookie`/`getSession` (httpOnly cookie `dsms_session`, 8h expiry); `requireAdmin()` helper for API routes returning the user or throwing 401.
- **Verify:** unit-test token round-trip (sign then verify yields the payload). Commit.

**Task 1.2 — Auth API + middleware**
- `api/auth/login` (validate with zod, verify password, set cookie, audit `LOGIN`), `logout` (clear cookie), `me` (return current user).
- `src/middleware.ts`: verify `dsms_session` for protected route prefixes; redirect to `/login` if missing/invalid. `matcher` covers admin routes only.
- **Verify:** curl login returns 200 + Set-Cookie; protected route without cookie redirects. Commit.

**Task 1.3 — Login page**
- `app/login/page.tsx`: branded split-screen login (university identity left, form right), email/password, error toast, redirect to `/dashboard`.
- **Verify:** browser — wrong password shows error; correct logs in. Commit.

**Task 1.4 — Admin shell**
- `app/(admin)/layout.tsx`: sidebar nav (Dashboard, Students, Degrees, Bulk Upload, AI Insights, Audit Log), top bar with university name, admin email, MetaMask connect slot, logout.
- `components/admin/sidebar.tsx`, `stat-card.tsx`, `risk-badge.tsx`.
- **Verify:** navigating admin routes keeps the shell; logout works. Commit.

**Task 1.5 — Audit helper + Students API**
- `src/lib/audit.ts`: `logAudit({actor, action, entityType, entityId, details})` writes an `AuditLog` row.
- `api/students` GET (list, search/filter, include record counts) + POST (zod-validated create, audit `CREATE`).
- `api/students/[id]` GET (with academic records + degrees), PUT (update, audit), DELETE (cascade, audit). Next 15: `await params`.
- **Verify:** curl CRUD cycle; audit rows appear. Commit.

**Task 1.6 — Academic records API**
- `api/academic-records` POST; `api/academic-records/[id]` PUT/DELETE. All audited. On any change to a student's records, recompute that student's risk via the ML model (Phase 4 wires the real model; until then a stub returning Low).
- **Verify:** curl add/edit/delete a record. Commit.

**Task 1.7 — Students UI**
- `students/page.tsx`: searchable/filterable table (reg no, name, program, status, risk badge), "Add Student" button.
- `students/new` + `students/[id]/edit`: `components/students/student-form.tsx` (shared, zod client validation).
- `students/[id]/page.tsx`: profile header, risk panel, academic-records table with inline add/edit/delete (`academic-record-form.tsx`), degrees list with issue status.
- **Verify:** browser — full CRUD on students and academic records works end to end. Commit.

**Task 1.8 — Dashboard (data)**
- `api/stats`: totals (students, by program, by status), recent admissions, degrees by blockchain status, risk-band distribution.
- `dashboard/page.tsx`: stat cards + a risk-distribution chart + recent-admissions list + recent-blockchain-tx placeholder (filled Phase 2).
- **Verify:** dashboard reflects seeded data. Commit.

**Phase 1 acceptance:** Admin can log in; create/read/update/delete students and academic records; every mutation is audited; dashboard shows live stats.

---

## Phase 2 — Blockchain Credential Issuance

**Task 2.1 — Hash + blockchain libraries**
- `src/lib/hash.ts`: `sha256Hex(buffer)` (Node `crypto`) and `sha256HexBrowser(arrayBuffer)` (`crypto.subtle`), both returning `0x`-prefixed 64-hex (bytes32-ready).
- `src/lib/blockchain.ts`: `getProvider()`, `getReadContract()`, `getServerSigner()`, `getWriteContract()`, `issueCredentialOnChain(hash, studentId)`, `batchIssueOnChain(hashes, studentIds)`, `verifyOnChain(hash)`, `getRecentIssuances(limit)`. ABI from `src/lib/abi`.
- **Verify:** unit test — `sha256Hex` and `sha256HexBrowser` produce identical output for identical bytes. Commit.

**Task 2.2 — Local chain deploy**
- `contracts/scripts/deploy.js`: deploy `DSMSRegistry`, print address.
- Start a Hardhat node (`npx hardhat node`), run `deploy.js` against `localhost`, write the address into `.env` (`CONTRACT_ADDRESS`, `NEXT_PUBLIC_CONTRACT_ADDRESS`).
- **Verify:** node script reads `totalCredentials` (== 0) through `getReadContract()`. Commit.

**Task 2.3 — Degree PDF generation**
- `src/lib/pdf.ts`: `generateDegreePdf(student)` with `pdf-lib` — branded certificate (university name, student name, reg no, program, graduation date, certificate ID). Returns a `Buffer`.
- `api/degrees/generate` POST `{studentId}`: generate PDF, save to `public/uploads/degrees/`, compute `sha256Hex`, create `Degree` row (`blockchainStatus=PENDING`), audit. Reject if the student already has a degree.
- **Verify:** call it for a graduated student → PDF on disk, `Degree` row created with a hash. Commit.

**Task 2.4 — Degree upload (existing PDFs)**
- `api/degrees` POST (multipart): accept an uploaded PDF for a student, store it, hash it, create `Degree` row. GET lists degrees with student + status.
- **Verify:** upload a PDF → row created. Commit.

**Task 2.5 — Single on-chain issuance**
- `api/degrees/[id]/issue` POST: load `Degree`, call `issueCredentialOnChain`, save `blockchainTxHash`/`issuerWallet`/`issuedAt`, set `blockchainStatus=ISSUED`, set student `status=GRADUATED`, audit `ISSUE`. Handle "already exists" gracefully.
- `components/degrees/issue-button.tsx` + `blockchain-status.tsx`.
- **Verify:** issue a degree → tx hash stored, status ISSUED, contract `totalCredentials` increments. Commit.

**Task 2.6 — Degrees page + MetaMask + dashboard tx panel**
- `degrees/page.tsx`: all degrees, hash, status, tx hash (explorer link when on Amoy), generate/issue actions.
- `components/degrees/metamask-connect.tsx` + `src/lib/web3-client.ts`: connect wallet, show address; "Issue via MetaMask" path using `BrowserProvider` (falls back to server signing). Persist connected wallet to the admin `User`.
- Dashboard recent-blockchain-tx panel reads recent issuances.
- **Verify:** browser — generate → issue → status flips; MetaMask connect shows address. Commit.

**Phase 2 acceptance:** A degree PDF can be generated/uploaded, hashed, and notarized on the local chain; tx hash is persisted and shown; MetaMask connects.

---

## Phase 3 — Public Verification & Transparency

**Task 3.1 — Verification API**
- `api/verify` POST `{hash}`: `verifyOnChain(hash)`; if valid, enrich with `Degree`/`Student` from DB (student name, program); return `{verified, timestamp, studentId, issuer, studentName?, programName?}`.
- **Verify:** curl with a known-issued hash → verified true; random hash → false. Commit.

**Task 3.2 — Public verification portal**
- `app/verify/page.tsx` + `components/verify/file-drop-zone.tsx`: drag-drop a PDF, hash **in the browser** (`sha256HexBrowser`), POST to `/api/verify`, render a clear "Verified ✅ / Not Found ❌" result card with issuer wallet, student ID, name, program, timestamp. Show the computed hash.
- **Verify:** browser — verify a genuine generated degree → ✅; edit one byte / upload a random file → ❌. Commit.

**Task 3.3 — Public landing page**
- `app/page.tsx`: professional landing — university identity, what DSMS does, CTAs to Verify a Degree, Transparency, Admin Login.
- **Verify:** links route correctly. Commit.

**Task 3.4 — Transparency feed + Audit log**
- `api/transparency`: `getRecentIssuances` (on-chain `CredentialIssued` events). `app/transparency/page.tsx`: public reverse-chronological feed (hash, student ID, issuer, time, tx).
- `api/audit` + `app/(admin)/audit-log/page.tsx`: filterable Web2 audit table.
- **Verify:** issue a degree → it appears in the transparency feed; mutations appear in the audit log. Commit.

**Phase 3 acceptance:** Anyone can verify a degree file in-browser; tampering is detected; public transparency feed and admin audit log are live.

---

## Phase 4 — Bulk Upload, ML Risk Model, OCR

**Task 4.1 — Logistic regression (TDD)**
- `src/lib/ml/logistic-regression.ts`: `standardize`, `sigmoid`, `train(X, y, {lr, epochs})` via gradient descent, `predictProba`, `accuracy`. Pure TS, no deps.
- **Verify:** unit test — trains on a linearly separable toy set to >95% accuracy. Commit.

**Task 4.2 — Features + risk model**
- `src/lib/ml/features.ts`: `extractFeatures(student+records)` → `{avgAttendance, minAttendance, avgAssignment, avgProject, attendanceTrend, lowScoreCount}`.
- `src/lib/ml/risk-model.ts`: `generateTrainingSet()` (realistic labelled synthetic data), `getModel()` (train once, cache, hold out 20% for metrics), `scoreStudent()` → `{score, band, contributions[]}` (per-feature standardized contribution for explainability), `retrain()`.
- **Verify:** unit test — a low-attendance/low-score profile scores High; a strong profile scores Low. Commit.

**Task 4.3 — AI API + dashboard integration**
- `api/ai/retrain` POST (retrain, rescore all students, persist `aiRiskScore`/`aiRiskBand`, audit). `api/ai/model` GET (weights, accuracy, precision/recall).
- Wire the real `scoreStudent` into the Phase 1.6 record-change hook and the seed.
- `app/(admin)/ai-insights/page.tsx`: model metrics, feature-weight chart, risk-distribution, ranked at-risk students with contribution breakdown.
- Student profile + students table show the real risk badge.
- **Verify:** browser — AI Insights renders metrics; lowering a student's attendance then retraining raises their risk. Commit.

**Task 4.4 — OCR**
- `src/lib/ocr.ts` + client use of `tesseract.js`: extract text from a scanned degree image; regex out candidate Name / ID / Graduation Date.
- Add an "Scan document (OCR)" control to the student form that pre-fills fields from an uploaded image.
- **Verify:** browser — uploading a clear text image pre-fills fields. Commit.

**Task 4.5 — Bulk CSV upload + batch issuance**
- `src/lib/csv.ts`: parse + zod-validate rows with `papaparse`.
- `api/bulk-upload` POST: parse CSV, batch-insert students (+ optional academic records), generate degree PDFs for rows flagged graduating, then one `batchIssueOnChain` call; return a per-row result report; audit `BATCH_ISSUE`.
- `app/(admin)/bulk-upload/page.tsx` + `components/bulk-upload/csv-uploader.tsx`: upload, preview, run, show the result report. Provide a downloadable CSV template.
- **Verify:** browser — upload the sample CSV → students created, degrees batch-issued in one tx, report shown. Commit.

**Phase 4 acceptance:** Real ML risk scores drive the dashboard; OCR pre-fills forms; bulk CSV upload imports students and batch-notarizes degrees on chain.

---

## Phase 5 — Polish, Documentation, End-to-End Verification

**Task 5.1 — UI polish** — consistent design pass via the frontend-design skill (landing, verify, dashboard, AI insights): cohesive palette, empty/loading/error states, toasts, responsive layout. Commit.

**Task 5.2 — README & deployment docs** — local run steps; Amoy deployment guide (wallet, faucet, redeploy, env); Vercel + Turso deployment guide; seeded admin credentials; sample CSV. Commit.

**Task 5.3 — End-to-end manual test** — full golden path: login → add student → add records → see risk → generate degree → issue on chain → verify publicly (✅) → tamper (❌) → transparency feed → bulk upload → AI retrain → audit log. Fix anything broken. Commit.

**Task 5.4 — Amoy deployment artifacts** — verify `deploy.js` runs against `amoy`; `vercel.json` / build config; `.env.example` complete. Commit.

**Phase 5 acceptance:** Polished UI, complete docs, every golden path verified working locally.

---

## 6. Execution & Parallelization Strategy

- **Phase 0** is partly parallel: the Hardhat contract project (Tasks 0.2–0.3) is fully isolated and can be built by a subagent while the main session scaffolds Next.js + Prisma (0.1, 0.4, 0.5).
- **Phases 1–3** are tightly integrated (shared interfaces, DB, auth) — build sequentially in the main session to avoid integration drift.
- **Phase 4** units (ML model 4.1–4.2, OCR 4.4) are isolated and parallelizable; CSV/bulk (4.5) depends on blockchain lib.
- Commit after every task. Each phase ends with a runnable, demoable app.

## 7. Self-Review

- **Spec coverage:** PRD Req 1 → Phase 1 (auth, dashboard). Req 2 → Phase 0 schema + Phase 1 CRUD. Req 3 → Phase 2. Req 4 → Phase 3 (verify). Req 5 → Task 4.5. Req 6 → Task 3.4 + audit throughout. AI 4.1 (risk) → Tasks 4.1–4.3. AI 4.2 (OCR) → Task 4.4. All six requirements + both AI features are covered.
- **Consistency:** Hash helpers `sha256Hex` / `sha256HexBrowser` used identically in issuance and verification. Blockchain functions named consistently across Tasks 2.1, 2.5, 3.1, 3.4. `blockchainStatus` values PENDING/ISSUED/FAILED used uniformly.
- **Risk notes:** Tesseract.js language data loads from CDN on first OCR use (needs internet once); degree files stored on local disk (deployment uses blob storage — documented in 5.2).
```
