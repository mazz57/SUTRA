from ortools.sat.python import cp_model

from app.services import allocation_common as common

CP_SAT_ORDER = (
    "One integer variable per reachable warehouse/shelter pair and resource. "
    "Hard constraints: never ship more than a warehouse holds, never deliver "
    "more than a shelter requires, and only use directed accessible routes. "
    "The objective maximises priority-weighted fulfilled demand with a small "
    "travel-time tie-break, so CRITICAL shelters are served before LOW ones "
    "while shorter routes are preferred. Resources are modelled independently."
)

# Priority weight per delivered unit. Large gaps guarantee that a higher
# priority shelter is always preferred over a lower one; the travel penalty is
# small enough to only break ties.
PRIORITY_UNIT_WEIGHT = {"CRITICAL": 1000, "HIGH": 100, "MEDIUM": 10, "LOW": 1}
MAX_SOLVE_SECONDS = 5.0

SOLVER_STATUS = {
    cp_model.OPTIMAL: "OPTIMAL",
    cp_model.FEASIBLE: "FEASIBLE",
    cp_model.INFEASIBLE: "INFEASIBLE",
    cp_model.MODEL_INVALID: "UNKNOWN",
    cp_model.UNKNOWN: "UNKNOWN",
}


def _route_reason(shelter, resource, initial_stock, graph, payload):
    stock_warehouses = [
        warehouse
        for warehouse in payload.warehouses
        if initial_stock[warehouse.id].get(resource, 0) > 0
    ]
    if not stock_warehouses:
        return common.REASON_NO_STOCK
    for warehouse in stock_warehouses:
        if (
            common.compute_shortest_path(
                graph, warehouse.nodeId, shelter.nodeId, common.ROUTING_WEIGHT
            )
            is not None
        ):
            return common.REASON_INSUFFICIENT
    return common.REASON_NO_ROUTE


def _collect_demands(payload, skipped):
    demands = {}
    for shelter in payload.shelters:
        for demand in shelter.demands:
            if not demand.isVerified:
                skipped.append(
                    {
                        "shelterId": shelter.id,
                        "resourceId": demand.resourceId,
                        "requiredQuantity": demand.requiredQuantity,
                        "reason": common.REASON_UNVERIFIED,
                    }
                )
                continue
            key = (shelter.id, demand.resourceId)
            entry = demands.get(key)
            if entry is None:
                demands[key] = {
                    "shelter": shelter,
                    "resource": demand.resourceId,
                    "required": demand.requiredQuantity,
                    "priority": demand.priority,
                }
            else:
                entry["required"] += demand.requiredQuantity
                if common.PRIORITY_RANK[demand.priority] < common.PRIORITY_RANK[
                    entry["priority"]
                ]:
                    entry["priority"] = demand.priority
    return demands


def find_cpsat_allocation(payload) -> dict:
    """CP-SAT resource allocation proposal (calculation only).

    Nothing is persisted; the solver only reads the payload supplied by the
    Express backend and returns a proposal with feasible routes.
    """
    graph, usable_edges, excluded_edges, inventory = common.prepare_allocation(
        payload
    )
    initial_stock = common.initial_inventory(payload)
    warehouse_by_id = {warehouse.id: warehouse for warehouse in payload.warehouses}
    shelter_by_id = {shelter.id: shelter for shelter in payload.shelters}

    allocations = []
    unmet = []
    skipped = []

    demands = _collect_demands(payload, skipped)

    model = cp_model.CpModel()
    variables = {}
    pair_routes = {}
    objective_terms = []

    for (shelter_id, resource), entry in sorted(demands.items()):
        shelter = entry["shelter"]
        for warehouse in payload.warehouses:
            stock = initial_stock[warehouse.id].get(resource, 0)
            if stock <= 0:
                continue
            pair = (warehouse.id, shelter_id)
            if pair not in pair_routes:
                pair_routes[pair] = common.compute_shortest_path(
                    graph,
                    warehouse.nodeId,
                    shelter.nodeId,
                    common.ROUTING_WEIGHT,
                )
            route = pair_routes[pair]
            if route is None:
                continue

            upper = min(stock, entry["required"])
            variable = model.NewIntVar(0, upper, f"x_{warehouse.id}_{shelter_id}_{resource}")
            variables[(warehouse.id, shelter_id, resource)] = variable

            travel_penalty = int(round(route["totalTravelTimeMin"] * 1000))
            coefficient = (
                PRIORITY_UNIT_WEIGHT[entry["priority"]] * 1_000_000 - travel_penalty
            )
            objective_terms.append(coefficient * variable)

    # Hard constraints, grouped by warehouse+resource and shelter+resource.
    by_warehouse_resource = {}
    by_shelter_resource = {}
    for (warehouse_id, shelter_id, resource), variable in variables.items():
        by_warehouse_resource.setdefault((warehouse_id, resource), []).append(variable)
        by_shelter_resource.setdefault((shelter_id, resource), []).append(variable)

    for (warehouse_id, resource), group in by_warehouse_resource.items():
        model.Add(
            sum(group) <= initial_stock[warehouse_id].get(resource, 0)
        )
    for (shelter_id, resource), group in by_shelter_resource.items():
        model.Add(sum(group) <= demands[(shelter_id, resource)]["required"])

    if objective_terms:
        model.Maximize(sum(objective_terms))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = MAX_SOLVE_SECONDS
    solver.parameters.num_search_workers = 1
    solver.parameters.random_seed = 0
    status = solver.Solve(model)
    solver_status = SOLVER_STATUS.get(status, "UNKNOWN")

    if solver_status in ("OPTIMAL", "FEASIBLE"):
        for (warehouse_id, shelter_id, resource), variable in variables.items():
            quantity = solver.Value(variable)
            if quantity <= 0:
                continue
            inventory[warehouse_id][resource] -= quantity
            allocations.append(
                common.allocation_line(
                    shelter_by_id[shelter_id],
                    warehouse_by_id[warehouse_id],
                    resource,
                    quantity,
                    pair_routes[(warehouse_id, shelter_id)],
                )
            )

    allocations.sort(
        key=lambda line: (
            line["resourceId"],
            line["shelterId"],
            line["warehouseId"],
        )
    )

    fulfilled = {}
    for allocation in allocations:
        key = (allocation["shelterId"], allocation["resourceId"])
        fulfilled[key] = fulfilled.get(key, 0) + allocation["allocatedQuantity"]

    for (shelter_id, resource), entry in sorted(demands.items()):
        delivered = fulfilled.get((shelter_id, resource), 0)
        if delivered >= entry["required"]:
            continue
        unmet.append(
            common.unmet_line(
                entry["shelter"],
                resource,
                entry["required"],
                delivered,
                _route_reason(
                    entry["shelter"], resource, initial_stock, graph, payload
                ),
            )
        )

    unmet.sort(key=lambda line: (line["resourceId"], line["shelterId"]))

    common.validate_allocation_output(payload, initial_stock, allocations)

    summary = common.build_summary(payload, allocations, unmet, skipped)
    verified_required = (
        summary["totalRequiredQuantity"] - summary["totalSkippedQuantity"]
    )
    objective_value = (
        round(summary["totalAllocatedQuantity"] / verified_required * 100, 2)
        if verified_required
        else 0.0
    )

    return common.build_result(
        payload,
        graph,
        usable_edges,
        excluded_edges,
        inventory,
        allocations,
        unmet,
        skipped,
        algorithm="CP_SAT",
        processing_order=CP_SAT_ORDER,
        extra={
            "solverStatus": solver_status,
            "objectiveValue": objective_value,
            "executionTimeMs": int(round(solver.WallTime() * 1000)),
            "solverObjectiveValue": int(round(solver.ObjectiveValue()))
            if solver_status in ("OPTIMAL", "FEASIBLE") and objective_terms
            else 0,
        },
    )
