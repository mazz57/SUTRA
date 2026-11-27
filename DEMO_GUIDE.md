# SUTRA — Live Demo Guide

This guide is for showing SUTRA (Smart Unified Transport and Relief Allocation) to a
professor or evaluator. The allocation numbers below were produced by live runs against the
DEMO scenario through Express and the Python optimiser.

---

## 1. What SUTRA does

SUTRA is a disaster-relief decision-support system. Given warehouses with stock, shelters
with demand, and a road network with some blocked links, it produces an allocation plan
that says **which warehouse ships how much of which resource to which shelter, and along
which route**.

React calls Express. Express reads PostgreSQL through Prisma, sends a validated scenario to FastAPI, and saves the returned plan in PostgreSQL.

Hard rules enforced by the stack:

- React never calls Python directly; only Express is public.
- Express owns all database access.
- Python is stateless: it receives one validated scenario and returns a plan. It never
  reads or writes the database.
- The optimiser never deducts warehouse inventory when planning.
- Allocations are never negative, never exceed stock, and never exceed demand.
- Closed roads are never used.
- Unmet demand is always returned explicitly with a deterministic reason code.
- Every run is persisted, so previous plans are preserved.

---

## 2. Prerequisites

- Node.js 20+ (tested on Node 22)
- Python 3.10+
- A PostgreSQL database with `DATABASE_URL` in `backend/.env`
- `backend/.env` also contains `PORT=4000` and `OPTIMIZER_URL="http://127.0.0.1:8000"`

From a fresh checkout, install dependencies, generate the Prisma client and apply migrations:

```cmd
cd optimizer
py -3.11 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt

cd ..\backend
npm install
npm run db:generate
npx prisma migrate deploy
npm run db:seed:demo

cd ..\frontend
npm install
```

`npm run db:seed:demo` is idempotent: it creates or refreshes the disaster named
**"DEMO Coastal Flood - Bay of Bengal Surge"** without touching non-demo data.

---

## 3. Start the three services

Open **three terminals**.

**Terminal 1 — optimisation service**

```cmd
cd optimizer
.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

Wait for `Uvicorn running on http://127.0.0.1:8000`.

**Terminal 2 — Express API**

```cmd
cd backend
npm run dev
```

Wait for the server to report it is listening on port 4000.

**Terminal 3 — React frontend**

```cmd
cd frontend
npm run dev
```

Open **http://localhost:5173**.

Quick sanity check: `http://127.0.0.1:4000/api/health` should return
`{"status":"ok", ...}` with the database reported as connected.

---

## 4. The DEMO scenario

| Entity | Count | Notes |
| --- | --- | --- |
| Warehouses | 3 | North Hub, Central Depot, South Depot |
| Shelters | 4 | Coastal High School, Community Hall East, Riverside Panchayat Building, Inland College Campus |
| Resources | 5 | Drinking Water, Rice, Medicine Kit, Blanket, Tarpaulin Sheet |
| Road nodes | 9 | One node per warehouse/shelter plus two junctions |
| Road edges | 22 | Bidirectional weighted links |
| Demand lines | 20 | Resource demand per shelter |

Expected CP-SAT result on the untouched network:

| Metric | Value |
| --- | --- |
| Total required | 5,110 units |
| Allocated | 4,680 units |
| Unmet | 430 units |
| Fulfilment | **91.59 %** |

Per-resource outcome:

| Resource | Required | Allocated | Unmet |
| --- | --- | --- | --- |
| Drinking Water | 1,700 | 1,700 | 0 |
| Rice | 1,300 | 1,300 | 0 |
| Medicine Kit | 200 | 200 | 0 |
| Blanket | 1,100 | 850 | 250 |
| Tarpaulin Sheet | 810 | 630 | 180 |

The unmet blanket and tarpaulin quantities are a genuine stock shortage, not a bug. The
plan reports `INSUFFICIENT_TOTAL_STOCK` for those lines instead of silently under-serving.

---

## 5. Suggested 10-minute demo script

### 5.1 Overview pages (2 minutes)

1. Open **Disasters** and select **DEMO Coastal Flood**. The selection applies to every page in this tab.
2. Show the **Dashboard** shelter counts and the latest saved plan. Open **Warehouses** and **Shelters** to inspect inventory and demands.
3. Open **Map** and click a road or node to inspect it. OpenStreetMap provides the background tiles. Choose North Hub as origin, Coastal High School as destination, and minimise travel time. Click **Find route** to show the 7.6 km, 13-minute baseline path.

### 5.2 Allocation page (3 minutes)

1. Go to **Allocation**.
2. Algorithm is **CP-SAT** by default. Click **Run allocation**.
3. Show the run header: the next version number, solver status `OPTIMAL` (or `FEASIBLE`), execution
   time in milliseconds, and fulfilment `91.59 %`.
4. Show the three KPI cards: demanded 5,110 / allocated 4,680 / unmet 430.
5. Open the **Allocation lines** tab. Point out warehouse, shelter, resource, quantity,
   distance, travel time, and the exact route node path.
6. Open the **Unmet demand** tab. Point out the blanket and tarpaulin shortages and the
   deterministic reason codes.
7. Change the algorithm to **Nearest-first**, run again, then **Proportional**. Switch to
   **Run history** and show that versions are preserved, not overwritten.

Talking point: all three algorithms obey the same invariants; they differ only in decision
order. CP-SAT optimises a global priority-weighted objective, nearest-first is greedy, and
proportional shares stock fairly by demand.

### 5.3 Disruption simulation (3 minutes)

1. Go to **Simulation**. The page loads the live road graph and immediately compares all
   three algorithms.
2. Point out the network counters: 9 nodes, 22 edges, 2 closed (20 usable).
3. In **Road disruption simulator**, select
   **North Hub → Coastal High School · 7.6 km · 13 min**, then click **Close this road**.
4. The page writes `isAccessible = false` to the database, re-runs all three algorithms,
   and shows the new comparison.
5. Explain the outcome: fulfilment stays at 91.59 % because an alternate path still
   reaches the shelter — the plan is *resilient*. The route chosen by nearest-first
   lengthens, which is why travel time matters.
6. Click **Restore this road** to reset the scenario.

Optional stronger demonstration: close both edges into a shelter so it becomes isolated.
Then the plan shows extra unmet demand for that shelter with reason code
`NO_REACHABLE_WAREHOUSE`, proving the closed roads are really excluded.

7. On **Shelters**, record a verified blanket demand, increase it by 100 and save. Return to **Simulation** to compare the new totals, then save a plan on **Allocation**. Reopen the baseline in history. Restore the original demand.
8. Select a feasible run and click **Approve plan**. Refresh to show the recorded approval time.

### 5.4 Analytics and wrap-up (2 minutes)

1. Open **Analytics** for persisted run totals and current demand versus warehouse stock.
2. Summarise: validated input, stateless solver, persisted output, explicit unmet demand,
   deterministic explanations, no inventory deducted.

---

## 6. API walkthrough (optional, for technical questions)

These PowerShell examples work directly on Windows.

Discover the DEMO disaster:

```powershell
$d = (Invoke-RestMethod "http://127.0.0.1:4000/api/disasters?limit=50").data |
     Where-Object { $_.name -like "DEMO*" }
$d.id
```

Read the road network:

```powershell
Invoke-RestMethod "http://127.0.0.1:4000/api/disasters/$($d.id)/road-network"
```

Create a persisted allocation run:

```powershell
Invoke-RestMethod "http://127.0.0.1:4000/api/disasters/$($d.id)/allocation-runs" `
  -Method Post -ContentType "application/json" `
  -Body '{"algorithm":"CP_SAT"}'
```

Compare all three algorithms without persisting anything:

```powershell
Invoke-RestMethod "http://127.0.0.1:4000/api/disasters/$($d.id)/allocation-compare" -Method Post
```

Close a road and reoptimise:

```powershell
$net = Invoke-RestMethod "http://127.0.0.1:4000/api/disasters/$($d.id)/road-network"
$edge = $net.data.edges | Where-Object { $_.travelTimeMin -eq 13 -and $_.distanceKm -eq 7.6 } |
        Select-Object -First 1
Invoke-RestMethod "http://127.0.0.1:4000/api/road-edges/$($edge.id)" `
  -Method Patch -ContentType "application/json" -Body '{"isAccessible":false}'
Invoke-RestMethod "http://127.0.0.1:4000/api/disasters/$($d.id)/allocation-compare" -Method Post
```

### Endpoint summary

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service and database health |
| GET | `/api/disasters` | List disasters |
| GET | `/api/disasters/:id/road-network` | Nodes and edges for a disaster |
| POST | `/api/disasters/:id/road-nodes` | Add a road node |
| POST | `/api/disasters/:id/road-edges` | Add a road edge |
| PATCH | `/api/road-edges/:id` | Open or close a road |
| DELETE | `/api/road-edges/:id` | Remove a road |
| POST | `/api/disasters/:id/allocation-runs` | Run one algorithm and persist it |
| GET | `/api/disasters/:id/allocation-runs` | Paginated run history |
| POST | `/api/disasters/:id/shortest-route` | Find a feasible directed route |
| POST | `/api/allocation-runs/:id/approve` | Record approval of a feasible plan |
| GET | `/api/allocation-runs/:id` | One persisted run |
| POST | `/api/disasters/:id/allocation-compare` | Compare all algorithms (no persistence) |

Every response uses one envelope:

- success: `{ "status": "success", "data": ... }`
- failure: `{ "status": "error", "error": { "code": "...", "message": "..." } }`

---

## 7. Reason codes you may be asked about

| Code | Meaning |
| --- | --- |
| `INSUFFICIENT_TOTAL_STOCK` | All reachable warehouses together cannot cover demand |
| `NO_STOCK_AVAILABLE` | No warehouse still holds this resource |
| `NO_REACHABLE_WAREHOUSE` | Every warehouse is disconnected by closed roads |
| `DEMAND_UNVERIFIED` | Demand was excluded from planning, e.g. unverified field report |
| `ALLOCATION_INVARIANT_VIOLATED` | Safety net: a rule was broken; the result is rejected |

---

## 8. Troubleshooting

**Frontend says it cannot reach the backend.**
Start Express: `cd backend && npm run dev`. The Vite proxy forwards `/api` to port 4000.

**Allocation returns 503 `OPTIMIZER_UNAVAILABLE`.**
The Python service is not running on port 8000. Start uvicorn, then retry. Express reports
this cleanly instead of hanging.

**Allocation returns 502 `OPTIMIZER_ERROR`.**
The Python service rejected the payload. Check the uvicorn terminal for the validation
message; Express passes the code through.

**"No disaster found" banner.**
Run `cd backend && npm run db:seed:demo`.

**Prisma client errors after pulling changes.**
Run `cd backend && npx prisma generate` (or `npm run db:generate`).

**Port already in use.**
Find and stop the old process, or run uvicorn on another port and update `OPTIMIZER_URL`.

**Repeat the demonstration.** Restore changed demand and road accessibility before creating the next baseline. Keep the previous runs so you can demonstrate version history.

**Undo a road change made during the demo.**
All road changes made in the Simulation page are real database writes. Use the
**Restore this road** button, or re-run the seed.

---

## 9. Verification already performed

| Check | Result |
| --- | --- |
| Optimiser unit and API tests (`pytest`) | 92 passed |
| Backend validation, mapping, plan integrity and approval tests (`npm test`) | 37 passed |
| Frontend lint (`npm run lint`) | clean |
| Frontend production build (`npm run build`) | succeeds |
| Live Express → Python → PostgreSQL allocation run | 4,680 allocated / 430 unmet |
| Road closure PATCH then reoptimise | succeeds, alternate route used |
| Run history and single-run retrieval | persisted and readable |

---

## 10. Known limitations

- Scenario selection is per browser tab. Approval records a review timestamp.
- Optimisation time budget is fixed for the project scale; this is not a
  high-availability deployment.
- Route rendering uses the stored weighted graph; it is not turn-by-turn navigation.
- Authentication and role-based access are outside the current project scope.
