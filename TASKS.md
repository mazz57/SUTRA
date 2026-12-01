
# SUTRA Development Tasks

## Phase 1 - Foundation
- [x] Create repository structure
- [x] Initialize React frontend (Vite + Tailwind + Router, Leaflet/Recharts installed, dashboard placeholder, /api proxy)
- [x] Initialize Express backend (Express 5, CORS, JSON, layered structure)
- [x] Initialize Python FastAPI service (Python 3.11 venv, pinned deps, GET /health)
- [x] Configure PostgreSQL and Prisma (Neon, initial migration applied)
- [x] Add health endpoints (Express GET /api/health with DB check)
- [x] Verify frontend and both backends run (5173 page 200; proxy /api/health -> Express 200; optimizer /health 200)

## Phase 2 - Core Data
- [x] Disaster CRUD (routes -> controller -> service -> Prisma, Zod validation, pagination, status filter, 404/400/409 handling)
- [x] Shelter CRUD (POST /api/disasters/:disasterId/shelters, GET/GET/PATCH/DELETE /api/shelters, Zod validation with lat/lon bounds, pagination, disasterId filter, 404 DISASTER_NOT_FOUND parent check, 409 FK conflict handling; tested against Neon, temp records cleaned up)
- [x] Warehouse CRUD (POST /api/disasters/:disasterId/warehouses, GET/GET/PATCH/DELETE /api/warehouses, Zod validation with lat/lon bounds, pagination, disasterId filter, 404 DISASTER_NOT_FOUND parent check, 409 FK conflict handling; fixed shelter+warehouse FK detection for Neon 23001 RESTRICT violations; tested against Neon, temp records cleaned up)
- [x] Resource management (GET/POST/GET/PATCH/DELETE /api/resources, shared validation factories (common.validation.js) and db-errors helpers, 409 NAME_CONFLICT on P2002 create+update, 409 FK conflict on delete, update schema without default to avoid resetting weightPerUnit; tested against Neon, temp records cleaned up)
- [x] Inventory management (POST /api/warehouses/:warehouseId/inventory, GET/GET/PATCH/DELETE /api/inventory, warehouse+resource existence checks, warehouseId/resourceId filters, 409 INVENTORY_EXISTS on @@unique(warehouseId,resourceId), non-negative quantity validation via shared validation factories and db-errors helpers; tested against Neon, temp records cleaned up)
- [x] Shelter demand management (POST /api/shelters/:shelterId/demands, GET/GET/PATCH/DELETE /api/demands, shelter+resource existence checks, shelterId/resourceId filters, requiredQuantity positive int (zero rejected), currentStock non-negative, 409 DEMAND_EXISTS on @@unique(shelterId,resourceId), demand accepted regardless of available inventory (shortage left to optimisation); tested against Neon, temp records cleaned up)
- [x] Seed demonstration scenario (backend/prisma/seed-demo.js via npm run db:seed:demo: 1 DEMO flood disaster, 3 warehouses, 4 shelters, 5 DEMO-prefixed resources, 15 inventory + 20 demand upserts, 9 road nodes + 22 edges (2 flooded/inaccessible); idempotent — run twice, record counts stable and no duplicates; intended shortages DEMO Blanket 250 and DEMO Tarpaulin Sheet 180; no deleteMany/truncation, non-demo data untouched, schema unchanged)

## Phase 3 - Algorithms
- [x] Road graph (optimizer POST /graph/build: Pydantic-validated payload of one disaster's nodes+edges from Express, NetworkX DiGraph with direction preserved, inaccessible edges excluded with EDGE_INACCESSIBLE reason, invalid data rejected 422 (unknown endpoint/duplicate/self-loop/zero distances), weakly-connected-component stats; pytest suite 15 tests passing; verified live against DEMO seed data — 9 nodes, 20 usable, 2 excluded, 1 component; no DB access in Python)
- [x] Dijkstra routing (optimizer POST /route/shortest reusing shared build_routable_digraph: nx.shortest_path by distanceKm or travelTimeMin, direction preserved, inaccessible edges never used, ordered node+edge path with totals and edge count; explicit errors ROUTE_NODE_NOT_FOUND / ROUTE_NOT_FOUND / ROAD_GRAPH_EMPTY / VALIDATION_ERROR; source==destination returns degenerate zero route; pytest suite 27 tests passing; verified live against DEMO data — central->coastal 10km/17min, flooded-edge detour 24km/39min; no DB access in Python)
- [x] Nearest-first allocation (optimizer POST /allocation/nearest-first: priority-ordered greedy, nearest warehouse by travel time first, per-resource independent inventory working copy never persisted, unverified demands skipped, unmet returned with deterministic reasons NO_STOCK_AVAILABLE / NO_REACHABLE_WAREHOUSE / INSUFFICIENT_TOTAL_STOCK / DEMAND_UNVERIFIED, per-resource totals and remaining inventory; pytest suite 51 tests passing including demo scenario)
- [x] Proportional allocation (optimizer POST /allocation/proportional: per-resource independent water-filling, reachable stock shared in proportion to remaining demand with largest-remainder rounding and shelter-id tie-break, repeated rounds redistribute reachability gaps, shares delivered nearest-first; same reason codes and invariant checks; pytest suite 63 tests passing)
- [x] CP-SAT optimisation (optimizer POST /allocation/cpsat: OR-Tools CP-SAT integer model per resource, hard constraints for warehouse stock, shelter demand and accessible directed routes only, objective maximises priority-weighted fulfilled demand with travel-time tie-break, single worker deterministic, solverStatus OPTIMAL/FEASIBLE/INFEASIBLE, fulfilment objectiveValue, executionTimeMs, same result shape and invariant checks; pytest suite 74 tests passing)
- [x] Allocation validation and reason codes (shared allocation_common: single reason-code catalogue returned in every result (NO_STOCK_AVAILABLE / NO_REACHABLE_WAREHOUSE / INSUFFICIENT_TOTAL_STOCK / DEMAND_UNVERIFIED), invariant checks before returning (positive allocations, warehouse stock never exceeded, shelter demand never exceeded) raising ALLOCATION_INVARIANT_VIOLATED; pytest suite 83 tests passing)
- [x] Algorithm comparison endpoint (optimizer POST /allocation/compare runs nearest-first, proportional and CP-SAT on the same payload, returns per-algorithm allocated/unmet/skipped/fulfilment/status/time and bestByAllocatedQuantity; pytest suite 92 tests passing; verified live with uvicorn)

## Phase 4 - Frontend
- [x] Dashboard (stat cards, demand-fulfilment banner, shelter capacity bars, unmet-demand list, quick links; renders DEMO Coastal Flood scenario)
- [x] Disaster page (disaster list, detail panel, shelters/warehouses summary, links to related views)
- [x] Shelter page (shelter list and demand breakdown per resource)
- [x] Warehouse page (warehouse selector and inventory levels per resource)
- [x] Allocation page (run summary, allocation lines and unmet-demand tabs)
- [x] Map view (SVG road network with warehouses, priority-coloured shelters, flooded roads and hover detail)
- [x] Simulation page (algorithm selector, road-closure toggle, simulated result and algorithm comparison)
- [x] Analytics and history (7-day fulfilment trend, demand-vs-stock bars, shelter population pie, algorithm comparison table)
  Frontend verification: `npm run lint` clean and `npm run build` succeeds; pages use the synthetic demo dataset from frontend/src/lib/demo-data.js as allowed by the PRD.

## Phase 4B - Live Integration
- [x] Express allocation orchestration (backend services optimizer.client.js, road-network.service.js, allocation.service.js and node-mapper.js: live payload from Prisma, name/nearest-node mapping, Python call, response validation, AllocationRun.resultJson + AllocationLine persistence, version per disaster, no inventory deduction)
- [x] Express road-network and allocation routes/controllers/validation (GET/POST road network, PATCH/DELETE edges, POST/GET allocation runs, GET one run, POST compare; registered in app.js under /api)
- [x] Live Allocation page (loads DEMO disaster, runs selected algorithm through Express, shows persisted run summary, allocation lines with names/routes, unmet and skipped demand, run history)
- [x] Live Simulation page (loads live road graph, closes/restores a road via PATCH, reoptimises all algorithms, shows per-resource comparison with best-algorithm highlight)
- [x] Live verification (Express -> Python -> PostgreSQL: CP-SAT 4680/5110 allocated, 430 unmet, 91.59%; road closure PATCH then reoptimise succeeded and was restored; run history v1/v2 persisted and retrievable)
- [x] Professor demo guide (DEMO_GUIDE.md: architecture, startup commands, scenario, 10-minute script, API walkthrough, troubleshooting, limitations)

## Phase 5 - Testing and Review
- [x] API tests (optimizer HTTP endpoints covered by 92 pytest tests via FastAPI TestClient across health, graph, routing, allocation and comparison; Express validation, node-mapper and db-error helpers covered by 27 node:test cases via `npm test` in backend)
- [x] Optimisation tests (nearest-first, proportional and CP-SAT unit + integration tests covering stock limits, demand limits, priority, resource independence, unverified demand, invalid input and result invariants)
- [x] Road closure test (closing the direct North Hub -> Coastal road reroutes via Central/Highway, blocked edge never used, totals preserved while the only-route case becomes NO_REACHABLE_WAREHOUSE)
- [x] Reoptimisation test (rerun after road closure or demand change produces a new plan while the previous result object remains unchanged; totals recomputed for the changed demand)
- [x] Algorithm comparison (demo scenario: all three fulfil 4680/5110 units; reachability-conflict scenario: CP-SAT allocates 20 units while greedy and proportional allocate 10)
- [x] Review documentation (TASKS.md updated; ARCHITECTURE.md updated with implemented optimizer endpoints, reason codes and request flow)

## Phase 6 - Visual Redesign
- [x] Design system and app shell ("Field Operations Dossier": bone/paper canvas, ink rail, hairline rules, sharp corners, Instrument Serif display numerals, Archivo UI text, IBM Plex Mono labels; token set in index.css via Tailwind v4 @theme; numbered dark sidebar, command top bar with live clock, health status and demo-data badge; grid-canvas main surface)
- [x] Dashboard redesign (full-bleed incident hero with editorial headline and priority-weighted fulfilment figure, four-cell stat ledger, shelter occupancy ledger, shortfall register, numbered action strip and footer)
- [x] Cross-page restyle (shared PageHeader component on all pages; slate/blue/emerald palette replaced with bone/ink/teal/signal/crimson/amber tokens; panels, tables, forms, banners, status tags and Recharts/MapView colours aligned to the new palette)
- [x] Verification (`npm run lint` clean, `npm run build` succeeds; generated CSS confirms custom theme tokens and utilities)

## Phase 7 - Professor demonstration roadmap
Review against PRD.md identified working CRUD endpoints, Dijkstra routing, three allocation algorithms, road closure comparison and persisted run history. At audit time the overview screens read fixtures and demand changes had no browser workflow.
- [x] Connect scenario selection, dashboard and analytics to current Express records and saved plans.
- [x] Enable scenario, shelter, demand, warehouse and inventory management through the browser.
- [x] Display the selected road network geographically and expose road maintenance.
- [x] Demonstrate demand changes and road closures followed by reoptimisation and historical review.
- [x] Correct the rehearsal instructions and execute the available verification suites.
- [x] Verify fulfilment reporting and add a coordinator approval timestamp for feasible saved plans.
- [x] Validate returned allocation quantities and routes at the Express persistence boundary and serialize per-scenario version assignment.
- [x] Expose the existing shortest-route calculation through Express and the map origin/destination controls.

### Rehearsal evidence

- All eight routes rendered in Edge against the live stack. Saved a shelter demand and calculated a route using the browser controls.
- The demo baseline allocated 4,680 of 5,110 units. Increasing verified blanket demand by 100 raised unmet demand from 430 to 530. Closing the 7.6 km North Hub link preserved allocated quantity. Both inputs were restored.
- Three concurrent saves produced distinct versions 5, 6 and 7. CP-SAT v7 was approved. The earlier approved v2 retained its baseline totals.
- Backend: 37 tests passed. Optimiser: 92 tests passed. Frontend lint and production build succeeded.
- Next task: present the ten-minute walkthrough in DEMO_GUIDE.md on the demonstration laptop.
- Browser registration check: created and selected a temporary scenario, registered a shelter and demand, registered a warehouse and stock, verified the quantities through Express, and removed the five temporary records.

## Phase 8 - Frontend display and API sync
- [x] Correct navigation, health reporting, empty and historical run states, comparison coverage, and narrow-screen overflow.
- [x] Compare all eight screens with live API data on desktop and mobile and run frontend verification.

Edge rendered all eight routes at 390 and 1440 pixels with no page-wide horizontal overflow. Checked live plan totals, facility names, node and edge selectors, and run count. Browser-only fixtures exercised missing historical snapshots and fully skipped demand. Frontend lint and build passed.

## Project report
- [x] Prepared SUTRA Mini Project Report.docx using the supplied report structure and recorded rehearsal evidence. Submission details await student confirmation.

## Phase 9 - UI/UX pass on all pages
- [x] Added shared UI primitives (`components/Ui.jsx`): panel/header, stat grid, badges, progress, tabs, empty/loading/error states and table/field styles in `index.css`.
- [x] Redesigned the reusable `RecordForm` into a sharp, collapsible authoring panel with labelled fields, inline validation feedback and compact edit mode.
- [x] Rebuilt the live section views behind `ScenarioView`: Dashboard, Disasters, Shelters, Warehouses, Road map and Analytics now render API data with the dossier design system.
- [x] Polished Allocation and Simulation with the shared primitives, responsive grids, sharp-corner controls and consistent status badges; aligned the in-map route planner controls.
- [x] Verified all eight routes render live data in headless Edge (desktop) with no runtime errors; `npm run lint` clean and `npm run build` succeeds.

## Presentation and report alignment
- [x] Reviewed the uploaded slides and report against the implementation, corrected the nine-slide presentation, and documented section-specific report updates in README.md.

## Live service and road map check (2026-12-01)

- [x] Verified Vite, Express, FastAPI and configured Neon PostgreSQL connectivity. Restarted Express with working database TLS access after reproducing a disconnected health response.
- [x] Checked the DEMO map in Edge, including loaded OpenStreetMap tiles and the route overlay. Both route weights bypassed a closed road using three accessible links (24 km, 39 min).
- [x] Backend tests (37), optimizer tests (92), frontend lint and production build passed.

## Deployment preparation
- [x] Removed retired fixture pages, starter assets and bundled editor skill files. Excluded local submission documents from Git.
- [x] Added a configurable public API URL and Vercel deep-link routing. Replaced the README and added DEPLOYMENT.md for Render, PostgreSQL and Vercel.
- [x] Verified 37 Express tests, 92 optimizer tests, frontend lint and a production build with a configured API URL.
- [ ] Deploy the demo and exercise a map route and saved allocation through the hosted frontend.

## Free backend deployment
- [x] Added a root Dockerfile, .dockerignore and deploy/start.sh to run Express and a loopback-only optimizer together. Updated DEPLOYMENT.md with the free deployment steps.
- [x] Built the Linux image and tested the seeded scenario with 512 MB and zero swap. A route and three sequential algorithm comparisons succeeded. Peak container memory was 134 MB with zero OOM events.
- [ ] Deploy this image to Render Free and verify the hosted demo.
