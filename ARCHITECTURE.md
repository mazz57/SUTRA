
# SUTRA Architecture

## Request Flow

React Frontend
    |
    v
Express REST API
    |
    +----> PostgreSQL through Prisma
    |
    +----> Python FastAPI Optimisation Service
                  |
                  +---- OR-Tools CP-SAT
                  |
                  +---- NetworkX / Dijkstra

## Responsibilities

### React
Dashboard, forms, allocation results, maps, charts and history.

### Express
Request validation, CRUD, database access, optimisation orchestration, allocation history and plan approval.
It builds the optimiser payload from live tables, calls the Python service, validates the
response and persists the run plus its allocation lines.

### Python
Allocation algorithms, route calculations, feasibility checks and optimisation metrics.

### PostgreSQL
Disasters, shelters, warehouses, resources, inventory, demands, roads, allocation runs and events.

## Public Express API (orchestration)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/disasters/:disasterId/road-network` | Nodes and edges for the disaster |
| `POST` | `/api/disasters/:disasterId/shortest-route` | Dijkstra route between selected road nodes |
| `POST` | `/api/disasters/:disasterId/road-nodes` | Add a road node |
| `POST` | `/api/disasters/:disasterId/road-edges` | Add a road edge |
| `PATCH` | `/api/road-edges/:id` | Open or close a road (disruption simulation) |
| `DELETE` | `/api/road-edges/:id` | Remove a road edge |
| `POST` | `/api/disasters/:disasterId/allocation-runs` | Run one algorithm, persist run and lines |
| `GET` | `/api/disasters/:disasterId/allocation-runs` | Paginated run history |
| `POST` | `/api/allocation-runs/:id/approve` | Record the first approval time for a feasible run |
| `GET` | `/api/allocation-runs/:id` | One persisted run with its lines |
| `POST` | `/api/disasters/:disasterId/allocation-compare` | Compare all algorithms without persisting |

### Allocation orchestration flow

1. Express loads the disaster, its road network, warehouses with inventory, shelters with
   demands, and resources.
2. `node-mapper` maps each warehouse/shelter to a road node by normalised name, falling
   back to the nearest node within 2 km.
3. Express calls one of the Python allocation endpoints with a validated payload.
4. Python returns a calculation-only plan (inventory unchanged).
5. Express checks the proposal, stores it in `AllocationRun.resultJson`, writes typed
   `AllocationLine` rows, and assigns the next `(disasterId, version)`.
6. React reads runs through Express only.

The optimiser is stateless and is never allowed to touch PostgreSQL.

## Internal Optimisation API

The Python service is stateless: it never touches PostgreSQL. Express supplies
one disaster's road network, warehouses/inventory and shelters/demands, and the
service returns a calculation-only proposal. Inventory is never deducted.

| Endpoint | Purpose |
| --- | --- |
| `GET /health` | Service and library versions |
| `POST /graph/build` | Build the routable directed graph and report usable/excluded edges |
| `POST /route/shortest` | Dijkstra route by `distanceKm` or `travelTimeMin` |
| `POST /allocation/nearest-first` | Priority-ordered greedy nearest-first allocation |
| `POST /allocation/proportional` | Water-filling proportional allocation |
| `POST /allocation/cpsat` | OR-Tools CP-SAT optimisation |
| `POST /allocation/compare` | Run all three algorithms on one payload |

### Allocation input
- Disaster ID
- Road nodes and edges (direction and accessibility preserved)
- Warehouses with inventory
- Shelters with verified/unverified demands and priority

### Allocation output
- Allocation quantities with route distance, travel time, node path and edge ids
- Unmet demand and skipped (unverified) demand
- Deterministic reason codes
- Per-resource totals and remaining inventory
- Algorithm status (`FEASIBLE`/`OPTIMAL`), execution time and fulfilment metric

### Reason codes
- `NO_STOCK_AVAILABLE` — no warehouse holds the resource
- `NO_REACHABLE_WAREHOUSE` — stock exists but no accessible directed route
- `INSUFFICIENT_TOTAL_STOCK` — reachable stock was exhausted
- `DEMAND_UNVERIFIED` — demand excluded from allocation

### Hard rules enforced before any result is returned
- Allocations are strictly positive.
- A warehouse never ships more than it holds.
- A shelter never receives more than it requires.
- Inaccessible edges are never used and direction is never reversed.
- Resource categories are calculated independently.
- Violations raise `ALLOCATION_INVARIANT_VIOLATED`.

Python must not directly access PostgreSQL.

