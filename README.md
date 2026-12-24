# TalentLens — Transparent AI Recruitment Platform

See [PROJECT_SPEC.md](./PROJECT_SPEC.md) for the full specification and confirmed architecture decisions.

## Current Status: Phase 1 Complete

- `/client` — React + Vite + Tailwind dark glassmorphism shell, design tokens (`src/styles/tokens.css`), AuthContext with silent refresh, Login/Register, and role-protected dashboards.
- `/server` — Express + MongoDB (Mongoose) API with Zod env/input validation, JWT access + rotating httpOnly refresh tokens (with reuse detection), rate limiting, RBAC/ownership middleware, and Vitest + Supertest suite.
- `/ml-service` — FastAPI microservice scaffold with constant-time `X-Internal-Secret` guard, single weights config (`app/matching_config.json`), skill aliases (`app/skill_aliases.json`), and Pytest suite.

## Exact Run Commands (Windows PowerShell)

### 1. Environment files (first time only)

```powershell
Copy-Item server\.env.example server\.env
Copy-Item ml-service\.env.example ml-service\.env
Copy-Item client\.env.example client\.env
```

Fill in `server\.env` with:
- Your MongoDB Atlas free-cluster `MONGODB_URI`
- Two different random secrets (min 32 chars) for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`
- A shared `ML_SERVICE_SECRET` matching `ml-service\.env`

Generate random secrets with:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 2. Start the ML Service (`http://127.0.0.1:8000`)

```powershell
cd ml-service
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Start the API Server (`http://localhost:5000`)

```powershell
cd server
npm run dev
```

### 4. Start the Client (`http://localhost:5173`)

```powershell
cd client
npm run dev
```

## Run Automated Tests

```powershell
# Server (auth, refresh rotation/reuse detection, RBAC, ownership)
npm --prefix server test

# ML service (secret header enforcement, matching config integrity)
& "ml-service\.venv\Scripts\pytest.exe" ml-service -v

# Client production build check
npm --prefix client run build
```
