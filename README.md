# SUTRA

Smart Unified Transport and Relief Allocation is a college decision-support project for planning disaster relief. An operator selects a disaster, records warehouse inventory and shelter demand, marks roads open or closed, and generates a delivery plan. Each saved run shows allocations and unmet demand. Generating a plan leaves stock unchanged.

## How the application works

| Directory | Role |
| --- | --- |
| `frontend/` | React and Vite interface for scenarios, facilities, maps, allocation history, simulation and analytics. Leaflet displays OpenStreetMap tiles. |
| `backend/` | Express validates requests, owns PostgreSQL access through Prisma, calls the optimizer and persists results and approvals. |
| `optimizer/` | Stateless FastAPI service. NetworkX computes routes over accessible directed roads. Allocation supports nearest-first, proportional and OR-Tools CP-SAT. |

## Run locally on Windows

Use Node.js 22.12 or later in the 22.x series, Python 3.11 and a PostgreSQL database. From the repository root, open three PowerShell terminals.

**1. Optimizer**

```powershell
cd optimizer
py -3.11 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

**2. Express and database**

Create `backend/.env` and set `DATABASE_URL` to your development PostgreSQL connection string. Express defaults to port 4000 and connects to the local optimizer on port 8000.

```powershell
cd backend
npm ci
npm run db:generate
npx prisma migrate deploy
npm run dev
```

For the synthetic coastal flood scenario, run `npm run db:seed:demo` once from a separate terminal in `backend/`. It refreshes demo records. Use a dedicated demo database.

**3. Frontend**

```powershell
cd frontend
npm ci
npm run dev
```

Open [the local app](http://localhost:5173). The development server forwards `/api` requests to Express. Check [Express and database health](http://localhost:4000/api/health) and [optimizer health](http://localhost:8000/health).

## Verification and deployment

| Directory | Commands |
| --- | --- |
| `backend/` | `npm test` |
| `optimizer/` | `.\.venv\Scripts\python -m pytest -q` |
| `frontend/` | `npm run lint` and `npm run build` |

The API currently accepts writes and allocation approvals without a login. Use disposable synthetic data for a public demonstration. Real operational use requires authentication and authorization on Express.

Follow the [Render and Vercel deployment guide](DEPLOYMENT.md) to publish a demo. The [live demo guide](DEMO_GUIDE.md) walks through the scenario and expected results.
