# Decentralized Student Management System — Technical Documentation

**Institution:** Maharshi Dayanand University
**Project type:** Hybrid Web2 / Web3 legacy management application
**Blockchain target:** Local EVM node (development) · Polygon Amoy testnet (production)

---

## 1. Abstract

The Decentralized Student Management System (DSMS) is a full-stack web
application that manages the entire student lifecycle — from admission to
degree issuance — in a conventional relational database, while anchoring
each issued degree certificate to a public blockchain so that its
authenticity can be verified by anyone, without trusting the issuing
institution's servers.

The system deliberately combines a **Web2 legacy system** (the part that
benefits from a fast, queryable, mutable database) with a **Web3 registry**
(the part that benefits from immutability and public auditability). Only the
*cryptographic hash* of each degree is written to the blockchain; the
documents and personal data remain off-chain. This separation is the core
design idea of the project.

---

### 1.1 On the name "decentralized"

Strictly, the *management* side is centralized — the university operates
the database and issues the credentials. The *verification* side, by
contrast, is fully decentralized: the credential's hash lives on a public
blockchain, and any verifier checks the document directly against the
chain without trusting the university's servers, staff, or availability.
This split — centralized issuance, decentralized verification — is the
same architecture as W3C Verifiable Credentials and most modern academic
credentialing protocols, all of which are referred to as "decentralized."
The name reflects the part of the design that delivers the new property
(public, trustless verification), not the part that is unchanged from a
traditional management system.

---

## 2. Problem Statement and Motivation

Academic credential fraud is a well-documented, costly problem. Traditional
verification requires an employer to contact the issuing university and
trust both that the university's records are intact and that the responding
staff member is honest. Centralized digital records can also be altered
after the fact, leaving no evidence.

A blockchain provides three properties that directly address this:

1. **Immutability** — once a record is written it cannot be silently
   changed.
2. **Public auditability** — anyone can inspect the registry.
3. **Decentralized trust** — verification does not depend on the
   university being online or cooperative.

However, a blockchain is a poor *database*: it is slow, expensive, public,
and append-only. Day-to-day operations — admissions, attendance, grading,
search — need a real relational database. DSMS therefore uses a **hybrid
architecture**: the database does the management work, the blockchain does
the *notarization* work, and a SHA-256 hash is the bridge between them.

---

## 3. Objectives

The system implements six functional requirements plus two enhancement
features:

1. A secure login interface for authorized university staff, covering the
   student lifecycle from admission to degree issuance.
2. A relational database of student records — admission data, attendance,
   assignment and project scores, and degree certificates.
3. On-chain storage of the **hash** of each degree certificate.
4. A public interface where anyone can verify a degree by uploading the
   file, returning the issuer, the student identifier, and the issuance
   timestamp.
5. A bulk-upload facility to process a batch of records for the registered
   institution.
6. A transparency view of system events.

Enhancements: an **AI dropout-risk model** and **OCR** for digitizing
legacy paper documents.

---

## 4. System Architecture

```
                 ┌─────────────────────────────────────────┐
                 │           Next.js Application            │
                 │                                          │
  Public  ─────► │  Public portal      Admin portal         │
  visitor        │  (/verify,          (/dashboard,         │
                 │   /transparency)     /students, …)       │
                 │        │                  │              │
                 │        ▼                  ▼              │
                 │     REST API routes (/api/*)             │
                 │        │            │           │        │
                 └────────┼────────────┼───────────┼────────┘
                          │            │           │
                          ▼            ▼           ▼
                   ┌───────────┐ ┌──────────┐ ┌──────────┐
                   │  Prisma   │ │ ethers.js│ │ ML model │
                   │  + SQLite │ │          │ │ (in-app) │
                   └───────────┘ └────┬─────┘ └──────────┘
                                      ▼
                              ┌────────────────┐
                              │ DSMSRegistry   │
                              │ smart contract │
                              │ (EVM chain)    │
                              └────────────────┘
```

The application is a single Next.js 16 project using the App Router. Pages
and API routes live together; the API routes are the trust boundary —
they authenticate the request, validate input, perform the operation, and
write an audit record. The smart contract is developed and tested in a
separate, isolated Hardhat project and consumed by the app only through its
compiled ABI.

**Request flow — issuing a degree:**

1. Admin opens a graduated student and requests a degree certificate.
2. The server generates a branded PDF (`pdf-lib`) and computes its SHA-256
   hash.
3. The PDF is stored; a `Degree` row is created with status `PENDING`.
4. The admin issues it; the server signs an `issueCredential` transaction
   and submits it to the chain.
5. On confirmation, the `Degree` row is updated to `ISSUED` with the
   transaction hash, and an audit entry is written.

**Request flow — verifying a degree:**

1. A visitor drops a PDF on the public `/verify` page.
2. The browser computes the file's SHA-256 hash locally — **the file is
   never uploaded**.
3. The hash is sent to the server, which queries the smart contract.
4. If the hash exists on-chain, the result is enriched with the off-chain
   record (student name, program) and returned as *Verified*.

---

## 5. Technology Stack and Rationale

| Layer | Choice | Why |
|-------|--------|-----|
| Framework | Next.js 16 (App Router) | One codebase for UI + API; minimal server setup |
| Language | TypeScript | Type safety across the full stack |
| Database | Prisma + SQLite | Real relational model; zero-config; schema is PostgreSQL-portable |
| Smart contract | Solidity `^0.8.24` + Hardhat | Industry-standard EVM toolchain with a strong testing framework |
| Web3 client | ethers v6 | Mature, well-typed Ethereum library |
| Auth | `jose` (JWT) + `bcryptjs` | Edge-compatible tokens; pure-JS password hashing |
| ML | Custom TypeScript | The predictive model is implemented from scratch (see §9) |
| OCR | Tesseract.js | In-browser optical character recognition |
| PDF | `pdf-lib` | Programmatic certificate generation |
| UI | Tailwind CSS v4 + shadcn/ui | Consistent, accessible component system |

All dependencies are free and open source.

---

## 6. Database Design

The relational schema (`prisma/schema.prisma`) has **seven tables**:

- **User** — university staff accounts: email, bcrypt password hash, role,
  optional linked wallet address.
- **DegreeProgram** — every programme the university offers (code, name,
  total semesters, `ACTIVE` / `DISCONTINUED` status). Discontinued
  programmes stay in the database so alumni records are preserved.
- **Student** — registration number (unique), name, **father's and
  mother's name**, contact details, enrollment date, FK to
  `DegreeProgram`, lifecycle status, and the cached AI risk score and
  band. A student record can only be hard-deleted within 90 days of
  creation; after that, the lifecycle status must be set to `WITHDRAWN`.
- **AcademicRecord** — one row per (student, semester). Holds the
  semester's **exam roll number**, attendance percentage, and remarks.
  Cascade-deletes with the student.
- **SubjectMark** — per-subject marks within a semester: subject code,
  subject name, **sessional (obtained / max)** and **end-of-semester
  exam (obtained / max)**. Total marks are computed as the sum. Cascade-
  deletes with the academic record.
- **Degree** — one degree certificate: file reference, the SHA-256
  `documentHash` (unique), the blockchain transaction hash, notarization
  status, issuer wallet, and issuance timestamp.
- **AuditLog** — an append-only record of every privileged action: the
  actor, action type, entity type, entity id, and a JSON detail payload.

Relationships: `User 1—* AuditLog`, `DegreeProgram 1—* Student`,
`Student 1—* AcademicRecord`, `AcademicRecord 1—* SubjectMark`,
`Student 1—* Degree`. The schema avoids database-native enums and array
types so it is portable to PostgreSQL (or libSQL / Turso) without
modification.

---

## 7. Smart Contract Design

`contracts/contracts/DSMSRegistry.sol` is a purpose-built Solidity contract.

```solidity
struct Credential {
    uint256 timestamp;   // block time of issuance
    string  studentId;   // human-readable registration number
    address issuer;      // the wallet that issued it
    bool    isValid;     // existence flag
}
mapping(bytes32 => Credential) public credentials;
```

**Functions**

- `issueCredential(bytes32 documentHash, string studentId)` — records one
  credential. Reverts if the hash already exists, preventing duplicate or
  conflicting registrations.
- `batchIssueCredentials(bytes32[] hashes, string[] ids)` — records many
  credentials in a single transaction, skipping any that already exist.
  This is what makes bulk issuance gas-efficient.
- `verifyCredential(bytes32 documentHash)` — a free `view` function
  returning `(isValid, timestamp, studentId, issuer)`.

**Design decisions**

- *Access control* — an `onlyAdmin` modifier restricts issuance to the
  deploying wallet (the university). Verification is intentionally public
  and unrestricted.
- *Duplicate prevention* — the `isValid` flag and the `require` check make
  each document hash registrable exactly once.
- *Events* — `CredentialIssued` and `BatchCredentialIssued` are emitted so
  that the transparency feed can be reconstructed entirely from chain logs.
- *Privacy* — only a 32-byte hash and a registration number are stored.
  No names, no documents, no personal data go on-chain.

The contract is covered by an 8-case Hardhat test suite
(`contracts/test/DSMSRegistry.test.js`) verifying issuance, verification,
duplicate rejection, access control, batch behavior, and event emission.

---

## 8. Core Feature Implementation

**8.1 Authentication & access control.** Staff sign in with email and
password (bcrypt-verified). The server issues a signed JWT stored in an
httpOnly cookie. A Next.js middleware verifies the token on every admin
route; API routes additionally re-check the session. The public portal
needs no authentication.

**8.2 Student records.** Full create/read/update/delete for students,
including father's and mother's names. Academic records are kept at two
levels: a per-semester record (exam roll number, attendance, remarks) and
a list of per-subject marks (subject code, subject name, sessional and
exam marks each with their own obtained / max). Every mutation is
validated with `zod` schemas and written to the audit log. A student can
only be hard-deleted within 90 days of creation; afterwards the record
must be preserved (status `WITHDRAWN`).

**8.3 Degree issuance.** The system generates an **official two-page**
certificate PDF — page 1 is the degree itself (with the overall
percentage and result), page 2 is a full marksheet listing every subject
in every semester with sessional, exam, and total marks. Generation is
blocked unless the student has a complete academic record set (one record
per semester of their programme, each with at least one subject). The
exact PDF bytes are SHA-256 hashed and notarized on-chain. Single and
batched issuance are both supported.

**8.4 Public verification.** Described in §4 and §12. The defining property
is that the visitor's file is hashed *in their own browser*; the server
only ever sees a hash.

**8.5 Bulk upload.** An admin uploads a CSV of students. The server parses
it, validates each row, batch-inserts the students (and first-semester
academic records), generates degree certificates for any rows marked
*graduated*, and notarizes all of those degrees in **one** batched
blockchain transaction. A per-row report (created / skipped / error) is
returned.

**8.6 Transparency & audit.** The public transparency ledger is built by
reading `CredentialIssued` events directly from the chain — it does not
depend on the application database. The admin audit log is the Web2
counterpart: a filterable, append-only history of every privileged action.

---

## 9. AI Component — Student Dropout-Risk Prediction

This component is implemented **from scratch** in TypeScript
(`src/lib/ml/`); no machine-learning library is used.

**9.1 Problem framing.** Predicting whether a student is at risk of
failure or dropout is framed as **binary classification**. The model
outputs a probability in `[0, 1]`, which is mapped to a Low / Medium / High
band.

**9.2 Feature engineering** (`features.ts`). Each student's raw academic
records are reduced to a fixed six-dimensional feature vector:

1. Average attendance
2. Lowest single-semester attendance
3. Average assignment score
4. Average project score
5. Attendance trend (the least-squares slope of attendance over semesters)
6. Number of low-performance semesters

**9.3 The model** (`logistic-regression.ts`). A logistic regression
classifier trained with **batch gradient descent**:

- z-score **feature standardization** (mean/standard-deviation per feature);
- the **sigmoid** activation;
- **L2 regularization** to control overfitting and keep the predicted
  probabilities well-spread rather than saturated;
- learning rate 0.3, 1200 epochs, L2 strength 0.12.

**9.4 Training data** (`risk-model.ts`). A real deployment would train on
years of historical graduate outcomes. For this project a **representative
labelled dataset of 600 student trajectories** is generated by a seeded
pseudo-random process: feature vectors are sampled across the ability
spectrum, an underlying risk is computed, observation noise is added, and a
binary label is assigned by thresholding. The dataset is reproducible
(fixed seed) and deliberately *not* perfectly separable, mirroring real
academic data.

**9.5 Evaluation.** The data is split 80/20 into training and test sets.
On the held-out test set the model achieves approximately **90% accuracy**,
with precision, recall and F1 all reported on the AI Insights page.

**9.6 Explainability.** For any student, the model exposes a per-feature
breakdown: the contribution of each feature to the risk score is
`weight × standardized_value`. The admin therefore sees not just *that* a
student is high-risk but *why* — e.g. "Low attendance" and "declining
attendance trend" as the dominant factors. The model can be retrained on
demand, which re-scores every student.

---

## 10. OCR Component

To digitize legacy paper records, the *Add Student* form accepts a scanned
image. Tesseract.js performs optical character recognition entirely in the
browser; a set of heuristic regular expressions (`ocr.ts`) then extracts
the registration number, full name and program, pre-filling the form for
the admin to review and confirm.

---

## 11. Security Considerations

- **Passwords** are stored only as bcrypt hashes.
- **Sessions** are signed JWTs in httpOnly cookies, verified by middleware.
- **Input** is validated with `zod` at every API boundary.
- **Privacy by design** — no personal data is written to the public
  blockchain; only an opaque hash and a registration identifier.
- **Auditability** — every privileged Web2 action is logged immutably, and
  every Web3 issuance is independently recorded on-chain.
- **Authorization on-chain** — the `onlyAdmin` modifier ensures only the
  university can issue credentials, while verification stays open to all.

---

## 12. The Hash-Based Verification Mechanism

SHA-256 is a cryptographic hash function: any input maps to a fixed
32-byte output, and changing a single bit of the input produces a
completely different output. DSMS uses this as a tamper-evident seal:

1. At issuance, the exact bytes of the degree PDF are hashed and the hash
   is stored on-chain.
2. At verification, the *visitor's* copy of the file is hashed — in their
   browser, using the Web Crypto API.
3. The two hashes are compared via the chain.

If the document is authentic and unmodified, the hashes match and the
credential is found. If even one byte has been altered, the hash differs
and verification fails. The 32-byte SHA-256 digest maps directly onto the
Solidity `bytes32` type, so no conversion or truncation is needed.

---

## 13. Testing and Verification

- **Smart contract** — 8 Hardhat test cases, all passing.
- **API layer** — every endpoint was exercised end-to-end: authentication,
  CRUD, degree generation and issuance, batch issuance, verification of
  genuine and tampered files, transparency, and audit.
- **Hash consistency** — independently confirmed that an external SHA-256
  implementation produces the same digest the application stores, proving
  the issuance and verification sides agree.
- **Build** — the application passes a clean production build with no
  TypeScript errors across all 32 routes.

---

## 14. Personal Contribution

The project is **not** an integration of a pre-built credentialing
product. The following were designed and implemented as original work:

- The **hybrid Web2/Web3 architecture** and the on-chain/off-chain split.
- The **`DSMSRegistry` smart contract** — data model, access control,
  duplicate prevention, batch issuance, events — and its test suite.
- The **complete full-stack application** — database schema, ~20 API
  endpoints, authentication, all admin and public interfaces.
- The **degree generation and SHA-256 verification mechanism**, including
  browser-side hashing.
- The **machine-learning model** — feature engineering, a logistic
  regression implemented from first principles (gradient descent, L2
  regularization, standardization, evaluation metrics), the training-data
  methodology, and the explainability layer.
- **Bulk processing**, **OCR integration**, and the **audit/transparency**
  subsystems.

Third-party libraries are used only as *tools* — a web framework, an ORM,
an Ethereum client, an OCR engine, a PDF library. The system design, the
contract, the application, the verification protocol and the ML model are
the contribution.

---

## 15. Limitations and Future Work

- The local Hardhat node keeps chain state in memory; production use
  targets the persistent Polygon Amoy testnet (and, ultimately, mainnet).
- The risk model is trained on a representative generated dataset; a real
  deployment would train on the institution's historical outcomes.
- Degree files are stored on the local filesystem; a cloud deployment
  would use object storage.
- Possible extensions: credential **revocation**, a wallet-based student
  portal, QR codes embedded in certificates, and email notifications.

---

## 16. Conclusion

DSMS demonstrates a legacy management system in which the blockchain is not
decorative but load-bearing: it is the component that makes a degree
**independently verifiable by anyone, forever**, while the relational
database does the operational work it is good at. The added AI risk model
and OCR show how such a system can be extended with data-science and
automation capabilities. Together they form a complete, coherent, and
genuinely original application.
