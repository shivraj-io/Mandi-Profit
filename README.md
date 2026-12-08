# MandiProfit (MVP)

Mandi price discovery and comparison platform helping farmers and their families quickly find and compare the latest reported crop rates across mandis without requiring an account.

- **Initial Coverage**: Ujjain district, Madhya Pradesh (configurable via `.env`).
- **Scope**: Rate discovery and comparison only (no accounts, profit/transport calculators, selling advice, forecasting, AI, alerts, maps, transactions, or historical charts).

---

## Architecture

```text
AGMARKNET (Data.gov.in)
   │  (server-side API key, paginated HTTPX + retry)
   ▼
Backend Worker / CLI (backend/app/services/ingestion.py)
   │  (DD/MM/YYYY parsing, Decimal validation, alias normalization, batch ON CONFLICT upsert)
   ▼
PostgreSQL (mandi_prices, sync_runs)
   │  (indexed queries + single-query window pagination)
   ▼
FastAPI /v1 API (backend/app/api/v1/routes.py)
   │  (/v1/health, /v1/filters, /v1/prices)
   ▼
Next.js Mobile-First UI (frontend/src/)
```

---

## Local Setup

### 1. Start PostgreSQL
```powershell
docker compose up -d db
```

### 2. Backend Setup & Migrations
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env and set DATA_GOV_API_KEY if running live AGMARKNET syncs
.\.venv\Scripts\python.exe -m alembic upgrade head
```

### 3. Populate Data (Live Sync or Sample Seed)
Run live sync (requires a valid `DATA_GOV_API_KEY` in `backend/.env`):
```powershell
cd backend
.\.venv\Scripts\python.exe -m app.cli sync
```

Or seed the PRD's Ujjain sample dataset locally for UI verification:
```powershell
cd backend
.\.venv\Scripts\python.exe -m app.cli seed-sample
```

### 4. Run Backend API & Scheduled Worker
```powershell
# Terminal 1: FastAPI server
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000

# Terminal 2 (optional): Scheduled background sync worker
cd backend
.\.venv\Scripts\python.exe -m app.worker
```

### 5. Run Frontend Dashboard
```powershell
cd frontend
Copy-Item .env.example .env.local
npm.cmd install
npm.cmd run dev
```
Open `http://localhost:3000`.

---

## Automated Verification

```powershell
# Backend tests (normalizer, ingestion retries/redaction, API query logic)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend TypeScript check & production build
cd frontend
.\node_modules\.bin\tsc.cmd --noEmit
npm.cmd run build
```

---

## Pre-Launch Verification Checklist (From PRD Section 09)
Before opening MandiProfit to public traffic, confirm:
1. **Official price units**: Confirm AGMARKNET values represent `INR/quintal` for all covered crops.
2. **Rate limits & schedule**: Verify `SYNC_INTERVAL_MINUTES` complies with Data.gov.in API quotas.
3. **Reuse & attribution terms**: Verify Data.gov.in open data license attribution wording.
4. **Coverage expansion**: Clear or widen `INGEST_STATE` / `INGEST_DISTRICT` in `backend/.env` only after verifying data quality for additional districts.
