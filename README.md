# TalentLens
🔗 **Live demo:** https://talent-lens-jade.vercel.app/
TalentLens is a full-stack, explainable AI recruitment platform built by a CS undergraduate to be easy to audit, test, and explain in interviews.

### The Problem It Solves
Many hiring tools act like a black box: candidates upload a resume and get silently rejected with no explanation, and recruiters see a single match number without knowing why. TalentLens breaks every match score into three clear parts (**50% required-skill overlap + 35% semantic similarity + 15% experience fit**), excludes personal information from embeddings and scoring, and **never auto-rejects anyone**. Scores only assist human reviewers.

> **Status:** All core features, tests, evaluation harness, demo seed scripts, and deployment config files are implemented locally. See [Not yet implemented](#not-yet-implemented) for items still pending from `PROJECT_SPEC.md`.

---

## Features

### For Candidates
- **Account & Auth:** Register with a `@gmail.com` address, strong password rules with live checklist, 6-digit Gmail OTP verification, sign in, and **Forgot password?** recovery via OTP.
- **Resume Upload & Review:** Drag-and-drop upload for text-based **PDF or DOCX** resumes (max **5 MB**). Clear error messages for empty, oversized, unsupported, spoofed, corrupted, encrypted, or scanned/image-only files.
- **Editable Parsed Profile:** Review and edit extracted `summary`, `skills`, `experience`, `projects`, `education`, and `yearsOfExperience`. Save corrections to mark the profile as reviewed.
- **Private Extracted Text:** View or delete your own raw extracted resume text (`DELETE /api/profile/resume`). Recruiters never see it.
- **Browse & Search Jobs:** Public job list (`/jobs`) with URL-synced search, skill filter, work mode (`remote`, `hybrid`, `onsite`), employment type (`full-time`, `internship`, `part-time`, `contract`), max required experience filter, sorting, and pagination.
- **Transparent Match Preview & Apply:** View a `ScoreRing`, animated component bars, matched skills, missing skills, and plain-English reasons **before** applying. Submit an optional cover note.
- **Application Tracking:** Track submitted applications on the dashboard and job detail page, including your saved apply-time match snapshot and stage history timeline (without recruiter actor names or private notes).

### For Recruiters
- **Job Management:** Create, edit, publish (`open`), save as `draft`, `close`, `reopen`, and delete jobs (with confirmation modal). Dashboard stats show total, open, draft, and closed counts.
- **Ranked Applicants & Kanban Pipeline:** View applicants for each owned job in **Kanban** (drag-and-drop or accessible dropdown) or **Ranked Table** views, sorted highest-to-lowest by match score.
- **Stage Transition Rules & Undo:** Enforced server-side — active stages (`Applied → Shortlisted → Interview`) allow forward moves (skipping allowed), `Rejected` from any active stage, and one step back to fix mistakes. `Offered` and `Rejected` are final except for **Undo last move**. Every move and undo is appended to `statusHistory`.
- **On-Demand Re-score:** Refresh an applicant's match snapshot against the latest profile and job (`trigger: "rescore"`), updating the `computedAt` timestamp.
- **Private Recruiter Notes:** Save internal notes on an application (`recruiterNotes`) that are never returned to candidates.
- **Hiring Analytics (`/recruiter/analytics`):** KPI strip (`Total Jobs`, `Total Applications`, `Avg Match Score`, `Offers Extended`) and three Recharts visualizations: **Applications per Job**, **Stage Funnel**, and **Most Common Missing Skills**.

---

## Tech Stack (and Why Each Part Is Used)

| Layer | Tools | Why |
| :--- | :--- | :--- |
| **Frontend** (`/client`) | React 18, Vite | Fast component UI and instant local dev/build bundling. |
| | Tailwind CSS + CSS design tokens | Centralizes the dark glassmorphism theme (`#07131F` bg, `#14B8A6` teal, `#3B82F6` blue, `#F59E0B` amber) in `tokens.css` so colors stay consistent and accessible (dark `#07131F` text on solid teal/amber buttons). |
| | React Router v6 | Role-protected routes (`/candidate/*`, `/recruiter/*`), URL-synced job filters, and SPA navigation. |
| | TanStack Query | Caching, loading/error states, and automatic cache invalidation after mutations. |
| | Framer Motion | Subtle 200ms transitions, animated `ScoreRing`/bars, respecting `prefers-reduced-motion`. |
| | Recharts | Responsive bar charts for recruiter analytics. |
| **API Server** (`/server`) | Node.js, Express | Lightweight REST API handling auth, validation, RBAC, uploads, and orchestration. |
| | MongoDB (Mongoose) | Flexible document storage for profiles, embedded match snapshots, status history, and TTL-indexed tokens/OTPs. |
| | Zod | Strict runtime validation for both `.env` configuration and incoming request bodies/queries/params. |
| | JWT + `bcryptjs` + `cookie-parser` | Short-lived in-memory access tokens paired with rotating `httpOnly` refresh cookies and salted password hashes. |
| | `multer` (`memoryStorage`) | Validates PDF/DOCX uploads (≤ 5 MB + magic bytes) strictly in RAM so raw files are never saved. |
| | `helmet`, `cors`, `express-rate-limit` | Security headers, explicit origin allowlist, and brute-force protection. |
| | Brevo HTTP API | Sends 6-digit OTP verification, password reset, and password-changed alert emails over HTTPS. |
| | Vitest + Supertest + `mongodb-memory-server` | Fast, isolated automated tests against a real in-memory MongoDB instance. |
| **ML Service** (`/ml-service`) | Python FastAPI | High-performance internal microservice isolating document parsing and ML inference from the Node server. |
| | `pdfplumber`, `python-docx` | In-memory text extraction from PDFs and DOCX files (including DOCX table layouts). |
| | FastEmbed (`BAAI/bge-small-en-v1.5`) + NumPy | Lightweight local ONNX embeddings (no external LLM API cost) and cosine similarity calculation. |
| | Pytest | Unit and API tests for secret checks, parsing errors, skill aliases, scorer math, and evaluation metrics. |

---

## Architecture & Folder Structure

```mermaid
flowchart LR
    U["Browser"] -->|HTTPS + httpOnly Cookie| C["React + Vite Client\n(/client)"]
    C -->|REST JSON + Bearer JWT| S["Express API Server\n(/server)"]
    S -->|Mongoose| DB[("MongoDB Atlas")]
    S -->|HTTP + X-Internal-Secret| ML["FastAPI ML Service\n(/ml-service)\npdfplumber · python-docx · FastEmbed"]
    S -->|HTTPS API| B["Brevo Email API\n(OTP & Security Alerts)"]
```

- **Server-only ML boundary:** The browser never calls `/ml-service`. Every internal route verifies the `X-Internal-Secret` header using constant-time comparison (`hmac.compare_digest`). FastAPI docs/OpenAPI endpoints are disabled.
- **No raw resume persistence:** Uploaded files stay in RAM, pass extension/MIME/magic-byte checks, are parsed in memory, and are discarded immediately.

```text
.
├── PROJECT_SPEC.md                  # Full project brief and confirmed design decisions
├── README.md
├── render.yaml                      # Render Blueprint config (server + ml-service)
│
├── client/                          # React + Vite frontend
│   ├── vercel.json                  # SPA rewrite rules for Vercel
│   ├── tailwind.config.js           # Maps CSS token variables into Tailwind classes
│   └── src/
│       ├── api/                     # Fetch client (with refresh queue) + endpoint wrappers
│       ├── components/
│       │   ├── applicants/          # ApplicantsKanban, StatusHistoryTimeline
│       │   ├── jobs/                # JobCard
│       │   ├── layout/              # AppShell, Navbar, Sidebar, ProtectedRoute
│       │   ├── matching/            # ScoreBreakdown
│       │   └── ui/                  # Button, Card, Input, Badge, Modal, ScoreRing,
│       │                            # Skeleton, Toast, EmptyState, ErrorState,
│       │                            # Pagination, SkillTagInput, PasswordChecklist
│       ├── context/                 # AuthContext, ToastContext
│       ├── pages/                   # Landing, Auth, ForgotPassword, CandidateDashboard,
│       │                            # Profile, JobList, JobDetail, RecruiterDashboard,
│       │                            # JobForm, RankedApplicants, Analytics, NotFound
│       ├── styles/                  # tokens.css (single source of truth), index.css
│       └── utils/                   # formatters, passwordRules, stages
│
├── server/                          # Express + MongoDB API
│   ├── src/
│   │   ├── app.js / server.js       # Exportable Express app + DB startup entry
│   │   ├── config/                  # Zod env validation, Mongoose connection
│   │   ├── controllers/             # auth, profile, job, application, analytics
│   │   ├── middleware/              # auth, role/ownership, validate, upload, rateLimit, error
│   │   ├── models/                  # User, RefreshToken, EmailOtp, CandidateProfile, Job, Application
│   │   ├── routes/                  # auth, profile, job, application, analytics, protected
│   │   ├── schemas/                 # Zod request schemas
│   │   ├── scripts/                 # seed.js, seedDemoJobs.js (idempotent)
│   │   ├── services/                # token, otp, email (Brevo), ml.client, matching
│   │   └── utils/                   # ApiError, asyncHandler, skills, statusTransitions
│   └── tests/                       # 7 Vitest suites (39 tests)
│
└── ml-service/                      # Python FastAPI microservice
    ├── Dockerfile                   # Python 3.12-slim single-worker image
    ├── requirements.txt
    ├── app/
    │   ├── main.py                  # FastAPI app + X-Internal-Secret dependency
    │   ├── config.py                # Env settings + JSON config loaders
    │   ├── matching_config.json     # Single source of truth for scoring weights & model
    │   ├── skill_aliases.json       # 43 canonical skill aliases (e.g. js -> javascript)
    │   ├── skills_catalog.json      # 78 known technical skills
    │   ├── schemas.py               # Pydantic models (extra="ignore" drops PII)
    │   ├── routes/                  # resume.py (/parse-resume), match.py (/embed-*, /match)
    │   └── services/                # document_parser, profile_extractor, skill_normalizer,
    │                                # embedder, scorer
    ├── eval/                        # Offline Precision@5 / NDCG@5 harness + empty CSV template
    └── tests/                       # 4 Pytest suites (22 tests)
```

---

## How Resume Parsing & Match Scoring Work

### Resume Parsing (`/parse-resume`)
1. Validates file is non-empty, ≤ **5 MB**, ends in `.pdf` or `.docx`, and matches magic bytes (`%PDF-` for PDF; `PK\x03\x04` + `word/document.xml` for DOCX).
2. Extracts text strictly in memory using `pdfplumber` (PDF) or `python-docx` (paragraphs **and** table cells for DOCX).
3. Fails cleanly with structured error codes for unreadable files: `EMPTY_FILE` (400), `FILE_TOO_LARGE` (413), `UNSUPPORTED_FILE_TYPE` / `INVALID_FILE_SIGNATURE` (415), `PDF_ENCRYPTED` / `CORRUPTED_FILE` / `INVALID_DOCX` / `NO_TEXT_FOUND` (422 for blank/scanned PDFs).
4. Deterministically detects section headings (`summary`, `skills`, `education`, `experience`, `projects`), normalizes skill aliases (`JS → javascript`, `NodeJS → node.js`, `Mongo → mongodb`, etc.), estimates `yearsOfExperience` from date ranges, and returns `warnings` when sections are missing.
5. Resets `reviewedAt` to `null` after every upload so candidates review and fix extracted details before saving.

### Transparent Match Scoring Formula
Weights live in **one file**: `ml-service/app/matching_config.json`.

```text
totalScore =
    0.50 * skillOverlapScore
  + 0.35 * semanticSimilarityScore
  + 0.15 * experienceFitScore
```

- **Required-skill overlap (50%):** `(|normalized(candidateSkills) ∩ normalized(requiredSkills)| / |normalized(requiredSkills)|) × 100` (returns `100` if a job has zero required skills).
- **Embedding cosine similarity (35%):** `clamp(cosine(candidateVec, jobVec), 0, 1) × 100` using `BAAI/bge-small-en-v1.5`.
- **Experience fit (15%):** Linear ramp — `100` if `minYearsExperience == 0`, else `min(100, (candidateYears / minYearsExperience) × 100)`.
- **Bias-free embedding inputs:**
  - Candidate vector uses **only** canonical `skills`, `experience[].description`, and `projects` (`title`, `description`, `technologies`). Name, email, contact details, company names, dates, college/education, `headline`, and `summary` are excluded.
  - Job vector uses `title`, `description`, and `requiredSkills`.
  - Both the Node client (`ml.client.js`) and FastAPI schemas (`extra="ignore"`) enforce this boundary.
- **Snapshot & Re-score:** Every application saves a `matchSnapshot` at apply time (`trigger: "apply"`, `computedAt`). Recruiters can explicitly refresh it via **Re-score** (`trigger: "rescore"`). Cached embeddings on `CandidateProfile` and `Job` are cleared automatically when relevant fields are edited.

### Known Limitations
- **No OCR:** Scanned or image-only PDFs cannot be parsed (`NO_TEXT_FOUND`).
- **Rule-based section parsing:** Unusual multi-column layouts or creative headings may miss fields (which is why candidates must review/correct the parsed profile).
- **Alias coverage:** Normalization covers the 43 aliases in `skill_aliases.json` and 78 skills in `skills_catalog.json`; unlisted variants depend on the semantic embedding component instead of exact overlap.
- **Experience heuristic:** Date-range estimation parses common English month/year formats and sums durations without merging overlapping internships.
- **Not validated on real labels yet:** Scoring weights are configured by design (`50/35/15`) and have not yet been tuned against a completed hand-labeled evaluation dataset.

---

## Authentication & Security

- **Gmail-only registration:** Both client and server accept only `@gmail.com` addresses on registration.
- **Strong passwords:** `8–64` characters requiring uppercase, lowercase, number, and special character (live client checklist + Zod enforcement), hashed with `bcryptjs` (`12` rounds outside tests).
- **JWT + rotating refresh cookie:**
  - Short-lived access token (`15m`) kept **only in React memory** (never `localStorage`).
  - Refresh token (`7d`) stored in an **`httpOnly` cookie** (`path: /api/auth`, `SameSite=Lax` locally, `SameSite=None; Secure` in production).
  - MongoDB stores only the **SHA-256 hash** of each refresh token with a TTL index.
  - Every refresh rotates to a new token. Replaying a revoked token triggers **reuse detection** and revokes all active sessions for that user.
- **6-digit email OTP (Brevo HTTP API):**
  - Generated with `crypto.randomInt`, stored as a salted `SHA-256` hash, verified with `crypto.timingSafeEqual`.
  - **10-minute expiry** (MongoDB TTL), **single-use**, **max 5 failed attempts** (locks and invalidates the code), **60s resend cooldown + max 5 OTPs/hour**.
  - Strictly separated by `purpose` (`verify_email` vs. `reset_password`).
  - Login is blocked (`403`) until Gmail verification succeeds.
- **Forgot password:** Returns the exact same `200` message whether or not the email exists (anti-enumeration). After reset, **all** active refresh sessions are revoked and a confirmation email is sent.
- **RBAC, ownership & privacy:**
  - Role middleware (`candidate` / `recruiter`) protects every private route.
  - Ownership checks restrict job edits/closures/deletions, applicant lists, status moves, notes, and re-scoring to the owning recruiter.
  - `passwordHash`, `resumeExtractedText`, `embedding`, and `recruiterNotes` all use `select: false` in Mongoose.
- **Rate limiting:** `200` requests / 15 min on `/api`, `25` requests / 15 min on auth endpoints (skipped in `test` mode).

---

## Main API Endpoints

### Server (`/api`)
| Area | Method & Route | Access | Purpose |
| :--- | :--- | :--- | :--- |
| Health | `GET /api/health` | Public | Server health check |
| Auth | `POST /api/auth/register` | Public | Register (`@gmail.com` + strong password), send verification OTP |
| Auth | `POST /api/auth/verify-email` | Public | Verify 6-digit `verify_email` OTP and start session |
| Auth | `POST /api/auth/resend-verification` | Public | Resend verification OTP (generic response) |
| Auth | `POST /api/auth/login` | Public | Sign in (blocked with `403` if unverified) |
| Auth | `POST /api/auth/forgot-password` | Public | Request `reset_password` OTP (generic response) |
| Auth | `POST /api/auth/reset-password` | Public | Reset password with OTP, revoke all sessions, send alert email |
| Auth | `POST /api/auth/refresh` | Cookie | Rotate refresh cookie and issue new access JWT |
| Auth | `POST /api/auth/logout` | Cookie | Revoke refresh session and clear cookie |
| Auth | `GET /api/auth/me` | Auth | Current user object |
| Profile | `GET /api/profile/me` | Candidate | Get own profile (includes `resumeExtractedText`) |
| Profile | `PUT /api/profile/me` | Candidate | Save reviewed profile edits & clear stale embedding |
| Profile | `POST /api/profile/resume` | Candidate | Upload PDF/DOCX (≤ 5 MB), parse via ML service |
| Profile | `DELETE /api/profile/resume` | Candidate | Clear extracted resume text & upload metadata |
| Jobs | `GET /api/jobs` | Public | List open jobs (`q`, `skill`, `workMode`, `employmentType`, `maxExp`, `sort`, `page`, `limit`) |
| Jobs | `GET /api/jobs/mine` | Recruiter | Own jobs + status aggregation stats |
| Jobs | `GET /api/jobs/:id` | Public/Auth | Job details (`draft`/`closed` visible only to owner) |
| Jobs | `POST /api/jobs` | Recruiter | Create job |
| Jobs | `PUT /api/jobs/:id` | Owner Recruiter | Update job & clear stale embedding if needed |
| Jobs | `PATCH /api/jobs/:id/close` | Owner Recruiter | Close job |
| Jobs | `PATCH /api/jobs/:id/reopen` | Owner Recruiter | Reopen job |
| Jobs | `DELETE /api/jobs/:id` | Owner Recruiter | Delete job and its applications |
| Matching | `GET /api/jobs/:id/match-preview` | Candidate | Preview 50/35/15 breakdown without applying |
| Matching | `POST /api/jobs/:id/apply` | Candidate | Apply with optional `coverNote` and save `matchSnapshot` |
| Matching | `GET /api/applications/mine` | Candidate | Own applications (hides `recruiterNotes`) |
| Pipeline | `GET /api/jobs/:id/applicants` | Owner Recruiter | Ranked applicants + reviewed profiles (no `resumeExtractedText`) |
| Pipeline | `PATCH /api/applications/:id/status` | Owner Recruiter | Move stage (enforces rules) and append `statusHistory` |
| Pipeline | `POST /api/applications/:id/undo-status` | Owner Recruiter | Undo last move (single undo) and append `isUndo: true` |
| Pipeline | `PATCH /api/applications/:id/notes` | Owner Recruiter | Save private recruiter notes |
| Pipeline | `POST /api/applications/:id/rescore` | Owner Recruiter | Refresh `matchSnapshot` (`trigger: "rescore"`) |
| Analytics | `GET /api/analytics/overview` | Recruiter | Summary KPIs, applications per job, stage funnel, top 10 missing skills |
| RBAC Check | `GET /api/protected/candidate`, `/recruiter`, `/users/:userId` | Auth | Phase 1 role & ownership verification endpoints |

### ML Service (internal — `X-Internal-Secret` required except `/health`)
- `GET /health` — Public health check
- `GET /internal/ping` — Verify shared secret
- `GET /internal/matching-config` — Return active `matching_config.json`
- `POST /parse-resume` — Multipart PDF/DOCX extraction and structured parsing
- `POST /embed-candidate`, `POST /embed-job` — Compute normalized embeddings
- `POST /match` — Score candidate vs. job (accepts optional precomputed vectors)

---

## Data Models (MongoDB / Mongoose)

| Model | Purpose & Key Fields |
| :--- | :--- |
| **`User`** | `name`, `email` (unique), `passwordHash` (`select: false`), `role` (`candidate \| recruiter`), `isVerified`, `verifiedAt`. |
| **`RefreshToken`** | `userId`, `tokenHash` (SHA-256, unique), `expiresAt` (TTL index), `revokedAt`, `replacedByTokenHash`. |
| **`EmailOtp`** | `userId`, `email`, `purpose` (`verify_email \| reset_password`), `codeHash`, `salt`, `attempts`, `expiresAt` (TTL index), `usedAt`, `invalidatedAt`. |
| **`CandidateProfile`** | `userId` (unique), `headline`, `summary`, `skills[]`, `yearsOfExperience`, `experience[]`, `projects[]`, `education[]`, `resumeMeta`, `resumeExtractedText` (`select: false`), `parsingWarnings[]`, `reviewedAt`, `embedding[]` (`select: false`), `embeddingModel`. |
| **`Job`** | `recruiterId`, `title`, `company`, `location`, `workMode`, `employmentType`, `salaryRange`, `description`, `requiredSkills[]`, `niceToHaveSkills[]`, `minYearsExperience`, `status` (`draft \| open \| closed`), `embedding[]` (`select: false`), `embeddingModel`. |
| **`Application`** | `jobId`, `candidateId` (unique pair), `status`, `statusHistory[]` (`status`, `previousStatus`, `changedBy`, `changedAt`, `isUndo`, `note`), `coverNote`, `matchSnapshot` (`totalScore`, `components`, `matchedSkills`, `missingSkills`, `reasons`, `modelName`, `weightsVersion`, `trigger`, `computedAt`), `recruiterNotes` (`select: false`). |

---

## Local Setup (Windows PowerShell)

### 1. Copy environment templates
```powershell
Copy-Item server\.env.example server\.env
Copy-Item ml-service\.env.example ml-service\.env
Copy-Item client\.env.example client\.env
```

### 2. Environment variables (placeholders only)
- **`server/.env`**
  - `NODE_ENV=development`
  - `PORT=5000`
  - `CLIENT_ORIGIN=http://localhost:5173` (supports comma-separated origins in production)
  - `COOKIE_SAME_SITE=` (leave blank to auto-select `lax` locally / `none` in production)
  - `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/talentlens?retryWrites=true&w=majority`
  - `JWT_ACCESS_SECRET=<random-string-min-32-chars>`
  - `JWT_REFRESH_SECRET=<different-random-string-min-32-chars>`
  - `JWT_ACCESS_EXPIRES_IN=15m`
  - `JWT_REFRESH_EXPIRES_IN=7d`
  - `ML_SERVICE_URL=http://localhost:8000`
  - `ML_SERVICE_SECRET=<shared-secret-matching-ml-service>`
  - `BREVO_API_KEY=<your-brevo-api-key>`
  - `BREVO_SENDER_EMAIL=<your-verified-sender@gmail.com>`
  - `BREVO_SENDER_NAME=TalentLens`
  - `DEMO_PASSWORD=<demo-password-min-8-chars>` (used by seed scripts)
- **`ml-service/.env`**
  - `ML_HOST=127.0.0.1`
  - `ML_PORT=8000`
  - `ML_SERVICE_SECRET=<exact-same-secret-as-server>`
- **`client/.env`**
  - `VITE_API_URL=http://localhost:5000/api`

Generate strong random secrets locally:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Install dependencies
```powershell
npm --prefix server install
npm --prefix client install
python -m venv ml-service\.venv
& "ml-service\.venv\Scripts\pip.exe" install -r ml-service\requirements.txt
```

### 4. Seed demo data (optional, idempotent)
Make sure `DEMO_PASSWORD` is set in `server\.env` first.

```powershell
# Phase 9 seed: 4 pre-verified demo recruiters & 12 open [DEMO] fresher/internship jobs
npm --prefix server run seed:demo

# Or run from inside server\:
# npm run seed:demo

# Earlier Phase 8 seed: 1 recruiter, 3 candidates, 3 jobs, 4 sample applications
npm --prefix server run seed
```

Running either seed again updates existing records by unique keys without creating duplicates.

### 5. Run all 3 services (separate terminals)
```powershell
# Terminal 1 — ML Service (http://127.0.0.1:8000)
cd ml-service; .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2 — API Server (http://localhost:5000)
cd server; npm run dev

# Terminal 3 — Client (http://localhost:5173)
cd client; npm run dev
```

*(Note: The first live match request downloads the `BAAI/bge-small-en-v1.5` ONNX model once into FastEmbed's cache.)*

### 6. Run tests & production build
```powershell
npm --prefix server test                                # 7 suites, 39 tests
& "ml-service\.venv\Scripts\pytest.exe" ml-service -v   # 4 suites, 22 tests
npm --prefix client run build                           # Vite production build
```

---

## Evaluation Results

No evaluation results are reported yet because `ml-service/eval/my_labels.csv` currently contains headers only and `ml-service/eval/report.json` has not been generated.

Once you add your own hand-labeled `(job, candidate, relevance)` rows to `ml-service/eval/my_labels.csv` (see [ml-service/eval/README.md](./ml-service/eval/README.md)), run:

```powershell
cd ml-service
.\.venv\Scripts\python.exe -m eval.evaluate --csv eval/my_labels.csv --k 5 --relevant-threshold 2 --output-json eval/report.json
```

The script compares `keyword_only`, `embedding_only`, and `combined` (`50/35/15`) using the production scoring code and reports per-job and macro-averaged `Precision@5` and `NDCG@5`.

---

## Deployment

This project is **not yet deployed** (no live URLs exist yet), and includes ready-to-use configs for:
- **Database:** MongoDB Atlas M0 free cluster (allow `0.0.0.0/0` for Render outbound IPs).
- **Email:** Brevo free account (verify sender email, create API key).
- **Backend & ML Service (Render):** Connect the repo using [render.yaml](./render.yaml) to deploy `talentlens-ml` (`ml-service/Dockerfile`, health check `/health`) and `talentlens-server` (Node, health check `/api/health`). Set identical `ML_SERVICE_SECRET` on both, set `MONGODB_URI` and Brevo keys on `talentlens-server`, and set `ML_SERVICE_URL` to the deployed ML service URL.
- **Frontend (Vercel):** Import the repo with Root Directory `client` ([client/vercel.json](./client/vercel.json) handles SPA rewrites) and set `VITE_API_URL=https://<your-server-url>/api`.
- **Cross-site cookies & CORS:** Set `CLIENT_ORIGIN` on Render to your exact Vercel URL (no trailing slash) and keep `COOKIE_SAME_SITE=none`.
- **Demo data:** Run `npm --prefix server run seed:demo` once against your Atlas URI (with `DEMO_PASSWORD` set).

> **Render free-tier note:** Free Render web services have **512 MB RAM** and spin down after 15 minutes of inactivity. The Dockerfile limits workers and BLAS threads (`--workers 1`, `OMP_NUM_THREADS=1`), but `fastembed` + `onnxruntime` can still be tight in 512 MB during cold-start inference.

---

## Not Yet Implemented

Items mentioned in `PROJECT_SPEC.md` that are **not** built in the current code:
- **Full candidate account deletion (`DELETE /api/auth/account`):** Hard-deleting a candidate's `User`, `RefreshToken`s, `EmailOtp`s, `CandidateProfile`, `Application`s, and `statusHistory` is planned in the spec but not yet implemented. Only removing extracted resume text/metadata (`DELETE /api/profile/resume`) exists today.
- **Completed evaluation report & screenshots:** Hand-labeled CSV evaluation has not been run yet, and live deployment/screenshots are pending.

---

## Future Improvements
- Implement `DELETE /api/auth/account` with a confirmation modal and hard-delete cascade + automated tests.
- Complete a hand-labeled evaluation dataset (≥ 5 candidates per job) and tune weights in `matching_config.json` based on real `Precision@5` / `NDCG@5` numbers.
- Add OCR fallback (e.g., Tesseract) for scanned image-only PDFs.
- Merge overlapping date ranges when estimating `yearsOfExperience` and expand `skill_aliases.json` / `skills_catalog.json`.
- Code-split Recharts routes on the client (`React.lazy`) to reduce the initial JS bundle size.
- Remove the temporary local `server/test-mail.cjs` helper once Brevo verification is done (keep real tests in `server/tests/`).
