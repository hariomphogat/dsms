# DSMS — Demo & Presentation Guide

A step-by-step script for demonstrating the system, with the point each
step proves and answers to questions a reviewer is likely to ask.

---

## Before the demo

Start three things and leave them running:

```bash
npm run chain        # Terminal A — local blockchain
npm run chain:deploy # Terminal B — deploy the contract (once)
npm run dev          # Terminal B — the app
```

Open **http://localhost:3000**. Have a second, private/incognito browser
window ready for the public verification step.

---

## The narrative (≈ 8 minutes)

### 1. The problem (30s)
"Degree certificates are easy to forge and slow to verify. A verifier today
has to trust the university's servers and staff. This project fixes that by
putting a tamper-proof fingerprint of every degree on a blockchain."

### 2. Landing page → Admin dashboard (1 min)
- Open `/`, point out the public Verify / Transparency entry points.
- Sign in (`admin@mdu.ac.in` / `Admin@12345`).
- On the dashboard, show the student totals, the **AI risk distribution**,
  and the recent blockchain activity. *Proves: this is a real management
  system, not a single-purpose tool.*

### 3. Student lifecycle (1.5 min)
- Open **Students**, then a student profile.
- Add an academic record (attendance + scores) → the **AI risk score
  updates automatically**.
- *Proves: full relational records — admissions, attendance, grades.*

### 4. Issue a degree on the blockchain (2 min)
- Open a **graduated** student → **Generate Degree Certificate**.
- Show the generated PDF and its SHA-256 hash.
- Click **Issue to Blockchain** → the status becomes *On blockchain* with a
  transaction hash.
- *Proves: requirement 3 — the degree hash is notarized on-chain.*

### 5. Public verification — the key moment (2 min)
- **Download** the degree PDF you just issued.
- In the **private browser window**, open `/verify` (no login).
- Drop the PDF in → **Verified ✅** with issuer, student ID, timestamp.
- Now open the PDF in any editor, change one character, save, and verify
  again → **Not Found ❌**.
- *Proves: requirement 4 — anyone can verify; tampering is detected.*

### 6. Bulk upload (1 min)
- Open **Bulk Upload**, download the CSV template, upload it.
- Show the per-row report; graduates were notarized **in one batched
  transaction**. *Proves: requirement 5.*

### 7. AI Insights & Transparency (1 min)
- **AI Insights** — model accuracy (~90%), feature importance, and the
  explainable per-student risk breakdown.
- **Transparency** — the public ledger of every on-chain issuance.
- **Audit Log** — the immutable Web2 record of every admin action.

---

## Anticipated questions

**"What is actually your contribution here?"**
The blockchain library (ethers) and the EVM are tools — like a database or
a web framework. What was *built*: the smart contract and its data model;
the entire full-stack application and its ~20 API endpoints; the database
schema; the degree-generation and SHA-256 verification protocol; and the
machine-learning risk model, implemented from scratch (logistic regression
with gradient descent — no ML library). See `PROJECT_DOCUMENTATION.md` §14.

**"Why a blockchain and not just a database?"**
A database can be edited after the fact by whoever controls it, with no
trace. The blockchain entry is immutable and publicly auditable, so a
verifier does not have to trust the university's servers. The database
still does all the management work — the two are used for what each is
good at.

**"Does personal data go on the blockchain?"**
No. Only a 32-byte SHA-256 hash and a registration number. The documents
and personal records stay in the off-chain database.

**"How does verification detect tampering?"**
SHA-256 maps any file to a fixed fingerprint; changing one byte changes the
fingerprint completely. The verifier's browser hashes their copy of the
file and compares it to the chain. No match → not authentic.

**"Is the AI model real or a rule?"**
It is a genuine logistic-regression classifier trained by gradient descent
on a 600-sample dataset, evaluated on a held-out test set (~90% accuracy),
with per-feature explainability. The implementation is in `src/lib/ml/`.

**"Can it run on a real public blockchain?"**
Yes — it is built for the Polygon Amoy testnet. The same code targets a
local node for development; switching is one environment-variable change.
See the README.
