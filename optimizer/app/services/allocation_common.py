from app.core.errors import AppError
from app.services.road_graph_service import build_routable_digraph
from app.services.route_service import compute_shortest_path

# Route feasibility is always evaluated by travel time.
ROUTING_WEIGHT = "travelTimeMin"

# ShelterPriority enum values (Prisma schema), ordered most-urgent first.
PRIORITY_RANK = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}

# Deterministic reason codes shared by every allocation algorithm.
REASON_NO_STOCK = "NO_STOCK_AVAILABLE"
REASON_NO_ROUTE = "NO_REACHABLE_WAREHOUSE"
REASON_INSUFFICIENT = "INSUFFICIENT_TOTAL_STOCK"
REASON_UNVERIFIED = "DEMAND_UNVERIFIED"

# The full reason-code catalogue, exposed in results so the frontend never
# has to hardcode explanation strings.
REASON_CODES = {
    REASON_NO_STOCK: "No warehouse holds any stock of this resource.",
    REASON_NO_ROUTE: "Stock exists but no accessible directed route reaches this shelter.",
    REASON_INSUFFICIENT: "Reachable stock was exhausted before this demand was met.",
    REASON_UNVERIFIED: "Demand is not verified and was not considered for allocation.",
}


def prepare_allocation(payload):
    """Build the routable graph and a local working copy of inventory.

    Raises when the road network is empty or entities reference unknown nodes.
    No database is touched and inventory is only decremented in memory.
    """
    graph, usable_edges, excluded_edges = build_routable_digraph(payload)

    if graph.number_of_nodes() == 0:
        raise AppError(
            422,
            "ROAD_GRAPH_EMPTY",
            "No road network data exists for this disaster; no allocation can be computed",
        )

    validate_entities(payload, graph)
    return graph, usable_edges, excluded_edges, initial_inventory(payload)


def validate_entities(payload, graph) -> dict:
    # Warehouses and shelters must be unique and anchored to known road nodes.
    warehouse_ids = [warehouse.id for warehouse in payload.warehouses]
    if len(set(warehouse_ids)) != len(warehouse_ids):
        raise AppError(422, "WAREHOUSE_DUPLICATE", "Duplicate warehouse ids")
    shelter_ids = [shelter.id for shelter in payload.shelters]
    if len(set(shelter_ids)) != len(shelter_ids):
        raise AppError(422, "SHELTER_DUPLICATE", "Duplicate shelter ids")

    for warehouse in payload.warehouses:
        if warehouse.nodeId not in graph:
            raise AppError(
                422,
                "NODE_REFERENCE_NOT_FOUND",
                f"Warehouse {warehouse.id} references road node "
                f"{warehouse.nodeId} which is not in the network",
            )
    for shelter in payload.shelters:
        if shelter.nodeId not in graph:
            raise AppError(
                422,
                "NODE_REFERENCE_NOT_FOUND",
                f"Shelter {shelter.id} references road node "
                f"{shelter.nodeId} which is not in the network",
            )
    return {"warehouse_ids": warehouse_ids, "shelter_ids": shelter_ids}


def initial_inventory(payload) -> dict:
    """warehouseId -> resourceId -> availableQuantity (working copy)."""
    inventory = {}
    for warehouse in payload.warehouses:
        quantities = {}
        for item in warehouse.inventory:
            quantities[item.resourceId] = (
                quantities.get(item.resourceId, 0) + item.availableQuantity
            )
        inventory[warehouse.id] = quantities
    return inventory


def sorted_demands(payload) -> list:
    """Verified and unverified demands in deterministic processing order."""
    demands = []
    for shelter in payload.shelters:
        for demand in shelter.demands:
            demands.append((shelter, demand))
    demands.sort(
        key=lambda item: (
            PRIORITY_RANK[item[1].priority],
            -item[1].requiredQuantity,
            item[1].resourceId,
            item[0].id,
        )
    )
    return demands


def route_candidates(graph, payload, inventory, shelter, resource) -> list:
    """Warehouses holding stock of `resource` that can reach `shelter`.

    Returned nearest-first by travel time, warehouse id as tie-breaker.
    """
    candidates = []
    for warehouse in payload.warehouses:
        if inventory[warehouse.id].get(resource, 0) <= 0:
            continue
        route = compute_shortest_path(
            graph, warehouse.nodeId, shelter.nodeId, ROUTING_WEIGHT
        )
        if route is None:
            continue
        candidates.append(
            (route["totalTravelTimeMin"], warehouse.id, warehouse, route)
        )
    candidates.sort(key=lambda item: (item[0], item[1]))
    return candidates


def allocation_line(shelter, warehouse, resource, quantity, route) -> dict:
    return {
        "shelterId": shelter.id,
        "warehouseId": warehouse.id,
        "resourceId": resource,
        "allocatedQuantity": quantity,
        "routeDistanceKm": route["totalDistanceKm"],
        "routeTravelTimeMin": route["totalTravelTimeMin"],
        "routeNodePath": route["nodePath"],
        "routeEdgeIds": [edge["id"] for edge in route["edgePath"]],
    }


def unmet_line(shelter, resource, required, fulfilled, reason) -> dict:
    return {
        "shelterId": shelter.id,
        "resourceId": resource,
        "requiredQuantity": required,
        "fulfilledQuantity": fulfilled,
        "unmetQuantity": required - fulfilled,
        "reason": reason,
    }


def build_summary(payload, allocations, unmet, skipped) -> dict:
    # Per-resource totals keep categories independent and make the arithmetic
    # checkable: required == allocated + unmet + skipped.
    per_resource = {}
    for shelter in payload.shelters:
        for demand in shelter.demands:
            entry = per_resource.setdefault(
                demand.resourceId,
                {
                    "resourceId": demand.resourceId,
                    "requiredQuantity": 0,
                    "allocatedQuantity": 0,
                    "unmetQuantity": 0,
                    "skippedQuantity": 0,
                },
            )
            entry["requiredQuantity"] += demand.requiredQuantity

    for allocation in allocations:
        per_resource[allocation["resourceId"]]["allocatedQuantity"] += allocation[
            "allocatedQuantity"
        ]
    for line in unmet:
        per_resource[line["resourceId"]]["unmetQuantity"] += line["unmetQuantity"]
    for line in skipped:
        per_resource[line["resourceId"]]["skippedQuantity"] += line[
            "requiredQuantity"
        ]

    return {
        "demandLineCount": sum(len(shelter.demands) for shelter in payload.shelters),
        "allocationLineCount": len(allocations),
        "unmetLineCount": len(unmet),
        "skippedLineCount": len(skipped),
        "totalRequiredQuantity": sum(
            entry["requiredQuantity"] for entry in per_resource.values()
        ),
        "totalAllocatedQuantity": sum(
            entry["allocatedQuantity"] for entry in per_resource.values()
        ),
        "totalUnmetQuantity": sum(
            entry["unmetQuantity"] for entry in per_resource.values()
        ),
        "totalSkippedQuantity": sum(
            entry["skippedQuantity"] for entry in per_resource.values()
        ),
        "perResource": [per_resource[resource_id] for resource_id in sorted(per_resource)],
    }


def remaining_inventory(payload, inventory) -> list:
    return [
        {
            "warehouseId": warehouse.id,
            "resourceId": resource_id,
            "availableQuantity": quantity,
        }
        for warehouse in payload.warehouses
        for resource_id, quantity in sorted(inventory[warehouse.id].items())
    ]


def validate_allocation_output(payload, inventory_initial, allocations) -> None:
    """Enforce the hard optimisation rules before a result is returned.

    - allocations are strictly positive
    - a warehouse never ships more than it holds
    - a shelter never receives more than its required quantity
    """
    errors = []
    stock_used = {}
    demand_used = {}

    required_by_demand = {}
    for shelter in payload.shelters:
        for demand in shelter.demands:
            key = (shelter.id, demand.resourceId)
            required_by_demand[key] = (
                required_by_demand.get(key, 0) + demand.requiredQuantity
            )

    for allocation in allocations:
        quantity = allocation["allocatedQuantity"]
        if quantity <= 0:
            errors.append(
                f"non-positive allocation {allocation['warehouseId']}->"
                f"{allocation['shelterId']} {allocation['resourceId']}"
            )
        stock_key = (allocation["warehouseId"], allocation["resourceId"])
        demand_key = (allocation["shelterId"], allocation["resourceId"])
        stock_used[stock_key] = stock_used.get(stock_key, 0) + quantity
        demand_used[demand_key] = demand_used.get(demand_key, 0) + quantity

    for (warehouse_id, resource_id), used in stock_used.items():
        available = inventory_initial.get(warehouse_id, {}).get(resource_id, 0)
        if used > available:
            errors.append(
                f"warehouse {warehouse_id} shipped {used} of {resource_id} "
                f"but only holds {available}"
            )

    for (shelter_id, resource_id), used in demand_used.items():
        required = required_by_demand.get((shelter_id, resource_id), 0)
        if used > required:
            errors.append(
                f"shelter {shelter_id} received {used} of {resource_id} "
                f"but requires {required}"
            )

    if errors:
        raise AppError(
            500,
            "ALLOCATION_INVARIANT_VIOLATED",
            "Allocation result violates hard constraints: " + "; ".join(errors),
        )


def build_result(
    payload,
    graph,
    usable_edges,
    excluded_edges,
    inventory,
    allocations,
    unmet,
    skipped,
    *,
    algorithm,
    processing_order,
    extra=None,
) -> dict:
    data = {
        "disasterId": payload.disasterId,
        "algorithm": algorithm,
        "processingOrder": processing_order,
        "reasonCodes": REASON_CODES,
        "graph": {
            "nodeCount": graph.number_of_nodes(),
            "usableEdgeCount": len(usable_edges),
            "excludedEdgeCount": len(excluded_edges),
        },
        "allocations": allocations,
        "unmet": unmet,
        "skipped": skipped,
        "summary": build_summary(payload, allocations, unmet, skipped),
        "remainingInventory": remaining_inventory(payload, inventory),
        "shelters": [
            {"id": shelter.id, "name": shelter.name, "nodeId": shelter.nodeId}
            for shelter in payload.shelters
        ],
        "warehouses": [
            {"id": warehouse.id, "name": warehouse.name, "nodeId": warehouse.nodeId}
            for warehouse in payload.warehouses
        ],
    }
    if extra:
        data.update(extra)
    return {"status": "ok", "data": data}
