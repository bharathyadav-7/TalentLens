# TalentLens — Project Specification

> Status: **Phase 8 Complete — Auth Upgrades & Deployment Ready**

---

## 1. Original Project Brief

You are a senior full-stack and ML engineer. Help me build "TalentLens", an AI recruitment platform.
I am a CS undergraduate and must be able to explain every part in interviews.

FIRST: save this whole brief as PROJECT_SPEC.md and propose the folder structure and data models.
Write no application code until I approve.

### USERS
- Candidate: sign up, upload resume (PDF/DOCX), edit parsed profile, browse and apply to jobs,
  see match score with reasons and missing skills, track application status, delete own data.
- Recruiter: post and manage jobs, see applicants ranked by match score, view score breakdown,
  move applicants through Applied > Shortlisted > Interview > Offered/Rejected, view analytics.

### STACK
- `/client`: React + Vite, Tailwind CSS, React Router, TanStack Query, Framer Motion, Recharts
- `/server`: Node.js, Express, MongoDB (Mongoose), Zod, JWT access + refresh tokens
  (httpOnly cookie), role-based access control, rate limiting
- `/ml-service`: Python FastAPI, pdfplumber, python-docx, FastEmbed (`BAAI/bge-small-en-v1.5`)
- Only the server may call the ml-service, using a shared secret.

### MATCHING (no black box)
- `score = 50% required-skill overlap + 35% embedding cosine similarity + 15% experience fit`
- Normalise skill aliases (`JS = JavaScript`). Keep weights in one config file.
- Return each component, matched skills and missing skills.
- Never use name, gender, age, photo, address or college name in scoring.
- The score assists the recruiter and never auto-rejects anyone.

### UI DESIGN: dark glassmorphism
- Background `#0B1020` with soft blurred gradient blobs
- Primary `#6366F1`, secondary `#8B5CF6`, accent `#22D3EE`
- Success `#34D399`, warning `#FBBF24`, danger `#F87171`
- Text `#F8FAFC`, muted `#94A3B8`
- Glass cards: `rgba(255,255,255,0.06)`, `backdrop-filter: blur(16px)`,
  1px border `rgba(255,255,255,0.12)`, radius `16px`, soft shadow
- Font: Inter. Subtle 200ms transitions. Respect reduced-motion.
- Readable contrast (WCAG AA), fully responsive, with loading, empty and error states.
- Define colours once as design tokens and build reusable components.

### PAGES
Landing, Login/Register, Candidate dashboard, Profile and resume upload, Job list, Job detail
with match breakdown, Recruiter dashboard, Create/Edit job, Ranked applicants (table and
Kanban), Analytics, 404.

### RULES
- Validate all input; accept only PDF/DOCX up to 5 MB.
- Store extracted text and profile, not the raw file.
- Secrets in `.env` with a `.env.example`. Never hardcode keys.
- Check ownership on every protected route.
- Write tests for auth, permissions and scoring.
- Work one phase at a time. After each, tell me how to test it and explain the key decisions simply.
- If something is unclear, ask instead of guessing.

---

## 2. High-Level Architecture

```
[ React Client (/client) ]
          │  HTTPS / JSON + httpOnly refresh cookie
          ▼
[ Express API Server (/server) ] ──► [ MongoDB (Mongoose) ]
          │  HTTP + X-Internal-Secret header (server-only)
          ▼
[ FastAPI ML Service (/ml-service) ]
   - PDF / DOCX text extraction (in memory, no raw file saved)
   - Bias-free profile parsing & skill alias normalisation
   - Embeddings (BAAI/bge-small-en-v1.5 via FastEmbed)
   - Transparent matching engine (weights in one config file)
```

Key architectural guarantees:
- **Zero direct browser → ML calls**: The ML service validates a shared secret (`X-Internal-Secret`) using constant-time comparison (`hmac.compare_digest`) and binds only to an internal/localhost port.
- **No raw resume storage**: Uploaded files are held in RAM (`multer.memoryStorage()`), validated by extension, MIME type, and file magic bytes (5 MB limit), streamed to `/ml-service`, and discarded immediately.
- **Fairness by construction**: The embedding payload is constructed *strictly* from `skills`, `experience` descriptions, and `projects` (`title`, `description`, `technologies`). `headline`, `summary`, `name`, `email`, contact details, gender, age, photo, address, college name, and other personal information are never sent to the embedding model or scorer.
- **Strict data visibility**: `resumeExtractedText` is visible only to the owning candidate. Recruiters see only the reviewed, structured profile of candidates who applied to their own jobs.
- **Human-in-the-loop**: Every new application defaults to `Applied`. Scores are purely advisory and never trigger automatic rejection.

---

## 3. Proposed Folder Structure

```text
talentlens/
├── PROJECT_SPEC.md
├── README.md
├── .gitignore
│
├── client/                          # React + Vite frontend
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── styles/
│       │   ├── tokens.css           # Single source of truth for colour/glass/motion tokens
│       │   └── index.css            # Tailwind directives + background gradient blobs + Inter
│       ├── api/
│       │   ├── client.js            # Axios/fetch wrapper with access token & refresh queue
│       │   ├── auth.api.js
│       │   ├── jobs.api.js
│       │   ├── profile.api.js
│       │   ├── applications.api.js
│       │   └── analytics.api.js
│       ├── context/
│       │   └── AuthContext.jsx      # Access token in memory + user session state
│       ├── hooks/
│       │   ├── useAuth.js
│       │   ├── useJobs.js
│       │   └── useReducedMotion.js
│       ├── components/
│       │   ├── ui/                  # Reusable glass design-system primitives
│       │   │   ├── GlassCard.jsx
│       │   │   ├── Button.jsx
│       │   │   ├── Input.jsx
│       │   │   ├── Badge.jsx
│       │   │   ├── Modal.jsx
│       │   │   ├── Skeleton.jsx
│       │   │   ├── EmptyState.jsx
│       │   │   ├── ErrorState.jsx
│       │   │   └── ScoreRing.jsx
│       │   ├── layout/
│       │   │   ├── AppShell.jsx
│       │   │   ├── Navbar.jsx
│       │   │   └── ProtectedRoute.jsx
│       │   ├── matching/
│       │   │   ├── ScoreBreakdown.jsx
│       │   │   ├── SkillChipList.jsx
│       │   │   └── MatchReasonList.jsx
│       │   └── applicants/
│       │       ├── ApplicantsTable.jsx
│       │       └── ApplicantsKanban.jsx
│       ├── pages/
│       │   ├── LandingPage.jsx
│       │   ├── AuthPage.jsx         # Login & Register
│       │   ├── CandidateDashboardPage.jsx
│       │   ├── ProfileUploadPage.jsx
│       │   ├── JobListPage.jsx
│       │   ├── JobDetailPage.jsx
│       │   ├── RecruiterDashboardPage.jsx
│       │   ├── JobFormPage.jsx      # Create & Edit job
│       │   ├── RankedApplicantsPage.jsx
│       │   ├── AnalyticsPage.jsx
│       │   └── NotFoundPage.jsx
│       └── utils/
│           ├── formatters.js
│           └── constants.js
│
├── server/                          # Node.js + Express + MongoDB API
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── server.js                # Entry point (DB connect + listen)
│   │   ├── app.js                   # Express app setup (exportable for tests)
│   │   ├── config/
│   │   │   ├── env.js               # Zod-validated environment variables
│   │   │   └── db.js                # Mongoose connection
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── RefreshToken.js
│   │   │   ├── CandidateProfile.js
│   │   │   ├── Job.js
│   │   │   └── Application.js
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js   # Verify JWT access token
│   │   │   ├── role.middleware.js   # RBAC (candidate | recruiter)
│   │   │   ├── validate.middleware.js # Zod request validation
│   │   │   ├── upload.middleware.js # Multer memoryStorage, PDF/DOCX, 5MB, magic bytes
│   │   │   ├── rateLimit.middleware.js
│   │   │   └── error.middleware.js  # Centralized error handler
│   │   ├── schemas/                 # Zod schemas
│   │   │   ├── auth.schema.js
│   │   │   ├── profile.schema.js
│   │   │   ├── job.schema.js
│   │   │   └── application.schema.js
│   │   ├── services/
│   │   │   ├── token.service.js     # Access JWT + refresh cookie + rotation
│   │   │   ├── ml.client.js         # Internal HTTP client with X-Internal-Secret
│   │   │   └── analytics.service.js # MongoDB aggregation pipelines
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── profile.controller.js
│   │   │   ├── job.controller.js
│   │   │   ├── application.controller.js
│   │   │   └── analytics.controller.js
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── profile.routes.js
│   │   │   ├── job.routes.js
│   │   │   ├── application.routes.js
│   │   │   └── analytics.routes.js
│   │   └── utils/
│   │       ├── ApiError.js
│   │       └── asyncHandler.js
│   └── tests/
│       ├── auth.test.js             # Signup, login, refresh rotation, logout
│       ├── permissions.test.js      # RBAC + resource ownership checks
│       └── setup.js                 # mongodb-memory-server test harness
│
└── ml-service/                      # Python FastAPI microservice
    ├── .env.example
    ├── requirements.txt
    ├── pytest.ini
    ├── app/
    │   ├── main.py                  # FastAPI app + secret-header dependency
    │   ├── config.py                # Env settings + loader for matching_config.json
    │   ├── matching_config.json     # SINGLE source of truth for scoring weights
    │   ├── skill_aliases.json       # Canonical skill alias map (js -> javascript, etc.)
    │   ├── schemas.py               # Pydantic request/response models
    │   ├── services/
    │   │   ├── document_parser.py   # pdfplumber & python-docx extraction (in memory)
    │   │   ├── profile_extractor.py # Extract skills, experience, years (no PII scoring)
    │   │   ├── skill_normalizer.py  # Alias normalisation & matching helpers
    │   │   ├── embedder.py          # FastEmbed BAAI/bge-small-en-v1.5 singleton
    │   │   └── scorer.py            # Transparent 50/35/15 scoring engine
    │   └── routes/
    │       ├── health.py
    │       ├── resume.py            # POST /parse-resume
    │       ├── embed.py             # POST /embed
    │       └── match.py             # POST /match
    └── tests/
        ├── test_skill_normalizer.py
        ├── test_scorer.py           # Weights, aliases, edge cases, fairness invariance
        └── test_auth.py             # Rejects missing/invalid X-Internal-Secret
```

---

## 4. Proposed Data Models (MongoDB / Mongoose)

### 4.1 `User`
Authentication and role identity. Identity fields (`name`, `email`) are **never** passed to the matching engine.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `name` | String | Required, trimmed (display only) |
| `email` | String | Required, unique, lowercase, indexed |
| `passwordHash` | String | Required, bcrypt hash, `select: false` |
| `role` | Enum | `'candidate' \| 'recruiter'`, required |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

### 4.2 `RefreshToken`
Enables refresh token rotation, logout revocation, and automatic cleanup via MongoDB TTL index.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `userId` | ObjectId | Ref `User`, required, indexed |
| `tokenHash` | String | SHA-256 hash of refresh token, unique, indexed |
| `expiresAt` | Date | TTL index (`expireAfterSeconds: 0`) |
| `revokedAt` | Date | Optional (set on rotation or logout) |
| `createdAt` | Date | Timestamp |

### 4.3 `CandidateProfile` (1:1 with candidate `User`)
Stores structured job-relevant data, metadata, and extracted resume text — **never** the raw PDF/DOCX file.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `userId` | ObjectId | Ref `User`, unique, indexed |
| `headline` | String | Optional, max 120 chars (display only, excluded from embeddings) |
| `summary` | String | Optional, max 2000 chars (display only, excluded from embeddings) |
| `skills` | `[String]` | Canonical normalised skill strings (e.g. `['javascript', 'react']`) |
| `yearsOfExperience` | Number | Default `0`, range `0–60` |
| `experience` | `[Object]` | `{ title, company, durationMonths, description }` |
| `projects` | `[Object]` | `{ title, description, technologies: [String] }` |
| `resumeMeta` | Object | `{ originalFileName, fileType: 'pdf'\|'docx', fileSizeBytes, parsedAt }` |
| `resumeExtractedText` | String | Extracted text (not raw file), `select: false`, **candidate-only** |
| `embedding` | `[Number]` | 384-dim vector from `BAAI/bge-small-en-v1.5`, `select: false` |
| `embeddingModel` | String | Default `'BAAI/bge-small-en-v1.5'` |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

> **Fairness note:** `embedding` is generated **exclusively** from `skills`, `experience[].description`, and `projects` (`title`, `description`, `technologies`). Name, contact details, college name, `headline`, `summary`, gender, age, photo, address, and all other personal information are excluded from the vector and score.
>
> **Visibility note:** `resumeExtractedText` is returned **only** to the owning candidate. Recruiters viewing an applicant for one of their jobs receive only the reviewed, structured profile (`headline`, `summary`, `skills`, `yearsOfExperience`, `experience`, `projects`) and never `resumeExtractedText` or `embedding`.

### 4.4 `Job` (owned by recruiter `User`)

| Field | Type | Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `recruiterId` | ObjectId | Ref `User`, required, indexed |
| `title` | String | Required, trimmed |
| `company` | String | Required, trimmed |
| `location` | String | Required, trimmed |
| `workMode` | Enum | `'onsite' \| 'hybrid' \| 'remote'`, default `'remote'` |
| `employmentType` | Enum | `'full-time' \| 'part-time' \| 'internship' \| 'contract'` |
| `salaryRange` | Object | Optional `{ min, max, currency }` |
| `description` | String | Required |
| `requiredSkills` | `[String]` | Canonical normalised skills, min 1 |
| `niceToHaveSkills` | `[String]` | Optional context only (excluded from 50% required-skill overlap) |
| `minYearsExperience` | Number | Default `0`, min `0` |
| `status` | Enum | `'draft' \| 'open' \| 'closed'`, default `'open'`, indexed |
| `embedding` | `[Number]` | 384-dim vector from `title + description + requiredSkills`, `select: false` |
| `embeddingModel` | String | Default `'BAAI/bge-small-en-v1.5'` |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

### 4.5 `Application`
Links a candidate to a job and stores the full explainable score snapshot and human status audit trail.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `jobId` | ObjectId | Ref `Job`, required, indexed |
| `candidateId` | ObjectId | Ref `User`, required, indexed |
| `status` | Enum | `'Applied' \| 'Shortlisted' \| 'Interview' \| 'Offered' \| 'Rejected'`, default `'Applied'` |
| `statusHistory` | `[Object]` | `{ status, previousStatus?, changedBy, changedAt, isUndo: Boolean, note? }` |
| `coverNote` | String | Optional, max 1000 chars |
| `matchSnapshot` | Object | Snapshot taken at apply time (or refreshed via recruiter Re-score); includes `computedAt` and `trigger` |
| `recruiterNotes` | String | Optional, visible only to owning recruiter |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

**Allowed status transitions (enforced server-side):**
- Active stages (ordered): `Applied (0) → Shortlisted (1) → Interview (2)`
- Terminal stages: `Offered`, `Rejected`
- From an active stage:
  - **Forward** (skipping allowed): e.g. `Applied → Shortlisted / Interview / Offered`, `Shortlisted → Interview / Offered`, `Interview → Offered`
  - **Reject** from any active stage: `Applied / Shortlisted / Interview → Rejected`
  - **One step back** to fix mistakes: `Shortlisted → Applied`, `Interview → Shortlisted`
- From `Offered` or `Rejected`: **final** — the only allowed action is **undoing the last move** (reverting to the immediately preceding status recorded in `statusHistory`).
- Every status change and undo appends a new entry to `statusHistory` (never overwriting prior history).

Indexes:
- Unique `{ jobId: 1, candidateId: 1 }` (one application per candidate per job)
- `{ jobId: 1, 'matchSnapshot.totalScore': -1 }` (fast ranked applicant queries)

`matchSnapshot` shape:
```json
{
  "totalScore": 78.4,
  "components": {
    "skillOverlap": {
      "score": 80.0,
      "weight": 0.5,
      "weighted": 40.0,
      "matchedCount": 4,
      "requiredCount": 5
    },
    "semanticSimilarity": {
      "score": 74.0,
      "weight": 0.35,
      "weighted": 25.9,
      "rawCosine": 0.74
    },
    "experienceFit": {
      "score": 83.3,
      "weight": 0.15,
      "weighted": 12.5,
      "candidateYears": 2.5,
      "minRequiredYears": 3
    }
  },
  "matchedSkills": ["javascript", "react", "node.js", "mongodb"],
  "missingSkills": ["docker"],
  "reasons": [
    "Matched 4 of 5 required skills (80%)",
    "Strong semantic alignment with job description (cosine 0.74)",
    "2.5 yrs experience vs 3 yrs required (83% fit)"
  ],
  "modelName": "BAAI/bge-small-en-v1.5",
  "trigger": "apply",
  "computedAt": "2026-12-24T10:00:00.000Z"
}
```

---

## 5. Matching Formula & Single Config File

`ml-service/app/matching_config.json`:
```json
{
  "weights": {
    "skillOverlap": 0.50,
    "semanticSimilarity": 0.35,
    "experienceFit": 0.15
  },
  "embeddingModel": "BAAI/bge-small-en-v1.5",
  "version": "1.0.0"
}
```

- **Skill overlap (50%)**: `(|normalised(candidateSkills) ∩ normalised(requiredSkills)| / |normalised(requiredSkills)|) × 100`
- **Embedding cosine similarity (35%)**: `clamp(cosine_similarity(candidateVec, jobVec), 0, 1) × 100`
- **Experience fit (15%)**:
  - If `minYearsExperience == 0`: `100`
  - Else: `min(100, (candidateYears / minYearsExperience) × 100)`
- **Embedding inputs**:
  - Candidate embedding text: **only** canonical `skills`, `experience[].description`, and `projects` (`title`, `description`, `technologies`). Excludes name, contact details, college name, `headline`, `summary`, and all other personal info.
  - Job embedding text: `title`, `description`, and canonical `requiredSkills`.
- **Scoring trigger**: Snapshot created on apply (`trigger: "apply"`, `computedAt` stored). Recruiters can explicitly trigger a recalculation via the "Re-score" button (`trigger: "rescore"`, updates `computedAt`).
- **Final score**: rounded to 1 decimal place (`0.0–100.0`).
- **Weights are returned in every score response** so the server and client display the exact active weights without duplicating config.

---

## 6. High-Level API Surface

| Area | Method & Route | Access | Purpose |
| :--- | :--- | :--- | :--- |
| Auth | `POST /api/auth/register` | Public | Register candidate or recruiter |
| Auth | `POST /api/auth/login` | Public | Issue access JWT + httpOnly refresh cookie |
| Auth | `POST /api/auth/refresh` | Cookie | Rotate refresh token & issue new access JWT |
| Auth | `POST /api/auth/logout` | Auth/Cookie | Revoke refresh token & clear cookie |
| Auth | `GET /api/auth/me` | Auth | Current user info |
| Auth | `DELETE /api/auth/account` | Candidate | Hard-delete account, profile, extracted text, embeddings, applications, status history & tokens |
| Profile | `GET /api/profile/me` | Candidate | Get own parsed profile (includes `resumeExtractedText`) |
| Profile | `PUT /api/profile/me` | Candidate | Edit profile & re-embed skills/experience descriptions/projects |
| Profile | `POST /api/profile/resume` | Candidate | Upload PDF/DOCX (≤5 MB), parse via ML service |
| Jobs | `GET /api/jobs` | Public/Auth | List open jobs (filters/search/pagination) |
| Jobs | `GET /api/jobs/:id` | Public/Auth | Job details (+ live match preview for logged-in candidate) |
| Jobs | `GET /api/jobs/mine` | Recruiter | List own posted jobs |
| Jobs | `POST /api/jobs` | Recruiter | Create job & compute job embedding |
| Jobs | `PUT /api/jobs/:id` | Owner Recruiter | Update job & recompute embedding |
| Jobs | `DELETE /api/jobs/:id` | Owner Recruiter | Delete job & associated applications |
| Applications | `POST /api/jobs/:id/apply` | Candidate | Apply & store `matchSnapshot` (status: `Applied`, `trigger: "apply"`) |
| Applications | `GET /api/applications/mine` | Candidate | Track own applications & match breakdowns |
| Applications | `GET /api/jobs/:id/applicants` | Owner Recruiter | Ranked applicants + reviewed structured profiles (no `resumeExtractedText`) |
| Applications | `PATCH /api/applications/:id/status` | Owner Recruiter | Move applicant status (rules-validated) + append `statusHistory` |
| Applications | `POST /api/applications/:id/undo-status` | Owner Recruiter | Undo the last status move + append undo entry to `statusHistory` |
| Applications | `POST /api/applications/:id/rescore` | Owner Recruiter | Re-score against latest profile & job, update `matchSnapshot` & `computedAt` |
| Applications | `PATCH /api/applications/:id/notes` | Owner Recruiter | Save private recruiter notes |
| Analytics | `GET /api/analytics/overview` | Recruiter | Funnel counts, avg score per job, missing skills, trends |

---

## 7. Phased Build Plan

1. **Phase 1 — Project Scaffold & ML Service**
   - Repo setup, `.env.example` files, FastAPI app with `X-Internal-Secret` guard
   - PDF/DOCX parser, skill normaliser (`skill_aliases.json`), single weights config (`matching_config.json`)
   - FastEmbed integration (`BAAI/bge-small-en-v1.5`) & transparent 50/35/15 scorer
   - Pytest suite for auth secret, aliases, scoring math, and fairness invariance
2. **Phase 2 — Server Core, Auth & Ownership Security**
   - Express app, Zod env validation (`MONGODB_URI` for MongoDB Atlas free cluster), MongoDB models, rate limiting
   - JWT access + httpOnly rotating refresh tokens, RBAC, centralized errors
   - Auth & permission tests (using `mongodb-memory-server`)
3. **Phase 3 — Server Domain APIs & ML Integration**
   - `ml.client.js`, resume upload pipeline (memory-only, magic-byte validation, ≤5 MB)
   - Profile (`resumeExtractedText` candidate-only), Job CRUD, Application + `matchSnapshot` on apply, recruiter Re-score endpoint, strict status transition rules + undo + `statusHistory`, hard-delete candidate data
   - Analytics aggregation endpoints + tests (including transition rule & deletion tests)
4. **Phase 4 — Client Design System & Auth Shell**
   - React + Vite + Tailwind setup, design tokens (`tokens.css`), dark glassmorphism layout & blobs
   - Reusable components (`GlassCard`, `Button`, `Badge`, `ScoreRing`, states)
   - React Router, TanStack Query, AuthContext with silent refresh, Landing & Login/Register pages
5. **Phase 5 — Candidate Experience**
   - Candidate dashboard, Profile & resume drag-and-drop upload, editable parsed skills/experience
   - Job list, Job detail with explainable match breakdown & missing skills, Delete account flow
6. **Phase 6 — Recruiter Experience, Kanban & Analytics**
   - Recruiter dashboard, Create/Edit job form
   - Ranked applicants (sortable Table view + Kanban board enforcing transition rules + Undo last move + Re-score button + "Scored at" timestamp)
   - Recharts Analytics dashboard, 404 page, responsive/reduced-motion/WCAG AA polish

Each phase ends with clear **how to test** steps and a **plain-English explanation of key interview decisions**.

---

## 8. Confirmed Decisions

1. **Scoring snapshot & Re-score:** Snapshot saved on apply (`trigger: "apply"`), plus a recruiter **Re-score** button (`trigger: "rescore"`). `computedAt` timestamp is stored and displayed.
2. **Experience fit curve:** Linear ramp — `100` when `minYearsExperience == 0`, otherwise `min(100, candidateYears / minYearsExperience × 100)`.
3. **Status transitions:** Forward moves (skipping allowed), `Rejected` from any active stage, and one step back within active stages to fix mistakes. `Offered` and `Rejected` are final, except for undoing the last move. Every change (and undo) is recorded in `statusHistory`.
4. **Candidate data deletion:** Hard-delete the candidate's `User`, `RefreshToken`s, `CandidateProfile` (including extracted text and embeddings), `Application`s, and embedded `statusHistory`. Lower analytics funnel counts are acceptable.
5. **Extracted resume text visibility:** `resumeExtractedText` is visible **only** to the candidate. Recruiters see only the reviewed, structured profile for candidates who applied to their jobs.
6. **Database:** MongoDB Atlas free cluster, connection string read from `MONGODB_URI` in `.env` (automated tests use `mongodb-memory-server`).
7. **Embedding input scope:** **Only** `skills`, `experience` descriptions, and `projects`. Exclude `name`, contact details, college name, `headline`, `summary`, and all other personal information.
8. **Phase 8 Auth upgrades (A & B):**
   - Registration accepts **only `@gmail.com`** addresses (validated on client and server).
   - Passwords must be **8–64 characters** with uppercase, lowercase, number, and special character (live checklist on client), hashed with bcrypt.
   - **6-digit email OTP** via **Brevo HTTP API** (`BREVO_API_KEY` in `.env`): stored **hashed** (`SHA-256` with random per-OTP salt + `timingSafeEqual`), **10-minute expiry** (MongoDB TTL), **single-use**, **max 5 attempts**, **60s resend cooldown + max 5 OTPs/hour**, and **purpose-separated** (`verify_email` vs. `reset_password`).
   - Login is **blocked (`403`)** until Gmail is verified.
   - **Forgot password** returns an **identical `200` response** whether or not the email exists (anti-enumeration), revokes **all** active `RefreshToken` sessions after reset, and sends a **confirmation email**.
9. **Phase 8 Deployment & Demo Seed (C):**
   - Client on **Vercel** (`client/vercel.json` SPA rewrites), `server` and `ml-service` (`Dockerfile`) on **Render** (`render.yaml` Blueprint), database on **MongoDB Atlas M0**, email via **Brevo HTTP API**.
   - Cross-site production cookies use `SameSite=None; Secure` (`trust proxy: 1` behind Render); CORS accepts exact allowlisted `CLIENT_ORIGIN` (comma-separated).
   - Health checks: `GET /api/health` (server) and `GET /health` (ml-service).
   - Pre-verified **fake** demo accounts seeded via `npm --prefix server run seed` (idempotent).
