from app.services import allocation_common as common

PROPORTIONAL_ORDER = (
    "Each resource is handled independently. Only verified demands take part. "
    "At every round the reachable stock of the resource is shared across the "
    "shelters still needing it in proportion to their remaining demand "
    "(largest-remainder rounding, shelter id ascending on ties). Each share is "
    "then delivered nearest-first by travel time. Rounds repeat until no more "
    "stock can be delivered, so reachability gaps are redistributed."
)


def _demand_lines(payload, resource):
    lines = []
    for shelter in payload.shelters:
        for demand in shelter.demands:
            if demand.resourceId != resource:
                continue
            lines.append(
                {
                    "shelter": shelter,
                    "required": demand.requiredQuantity,
                    "remaining": demand.requiredQuantity,
                    "verified": demand.isVerified,
                }
            )
    lines.sort(key=lambda line: line["shelter"].id)
    return lines


def _reason_for(line, resource, initial_stock, graph, payload):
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
                graph, warehouse.nodeId, line["shelter"].nodeId, common.ROUTING_WEIGHT
            )
            is not None
        ):
            return common.REASON_INSUFFICIENT
    return common.REASON_NO_ROUTE


def _proportional_targets(active, total_stock, total_remaining):
    if total_stock >= total_remaining:
        return {index: line["remaining"] for index, line in enumerate(active)}

    raw = {
        index: line["remaining"] * total_stock / total_remaining
        for index, line in enumerate(active)
    }
    targets = {index: int(value) for index, value in raw.items()}
    leftover = total_stock - sum(targets.values())
    order = sorted(
        range(len(active)),
        key=lambda index: (
            -(raw[index] - targets[index]),
            active[index]["shelter"].id,
        ),
    )
    for index in order[: max(0, min(leftover, len(order)))]:
        targets[index] += 1
    return targets


def find_proportional_allocation(payload) -> dict:
    """Proportional allocation proposal (calculation only).

    Inventory is shared fairly across competing shelters instead of letting
    the first processed demand take everything. Nothing is persisted.
    """
    graph, usable_edges, excluded_edges, inventory = common.prepare_allocation(
        payload
    )
    initial_stock = common.initial_inventory(payload)
    warehouse_by_id = {warehouse.id: warehouse for warehouse in payload.warehouses}

    allocations = []
    unmet = []
    skipped = []

    resources = sorted(
        {demand.resourceId for shelter in payload.shelters for demand in shelter.demands}
    )

    for resource in resources:
        lines = _demand_lines(payload, resource)

        for line in lines:
            if not line["verified"]:
                skipped.append(
                    {
                        "shelterId": line["shelter"].id,
                        "resourceId": resource,
                        "requiredQuantity": line["required"],
                        "reason": common.REASON_UNVERIFIED,
                    }
                )
                line["remaining"] = 0

        for _ in range(1000):
            active = [line for line in lines if line["remaining"] > 0]
            if not active:
                break

            # Warehouse -> {active index: route} for every usable route.
            reachable = {}
            for warehouse in payload.warehouses:
                if inventory[warehouse.id].get(resource, 0) <= 0:
                    continue
                routes = {}
                for index, line in enumerate(active):
                    route = common.compute_shortest_path(
                        graph,
                        warehouse.nodeId,
                        line["shelter"].nodeId,
                        common.ROUTING_WEIGHT,
                    )
                    if route is not None:
                        routes[index] = route
                if routes:
                    reachable[warehouse.id] = routes

            if not reachable:
                break

            total_stock = sum(
                inventory[warehouse_id].get(resource, 0) for warehouse_id in reachable
            )
            total_remaining = sum(line["remaining"] for line in active)
            targets = _proportional_targets(active, total_stock, total_remaining)

            progress = False
            for index in sorted(targets, key=lambda i: active[i]["shelter"].id):
                need = targets[index]
                if need <= 0:
                    continue
                line = active[index]
                candidates = []
                for warehouse_id, routes in reachable.items():
                    if index not in routes:
                        continue
                    if inventory[warehouse_id].get(resource, 0) <= 0:
                        continue
                    candidates.append((routes[index], warehouse_id))
                candidates.sort(
                    key=lambda item: (
                        item[0]["totalTravelTimeMin"],
                        item[1],
                    )
                )
                for route, warehouse_id in candidates:
                    if need <= 0:
                        break
                    quantity = min(need, inventory[warehouse_id].get(resource, 0))
                    if quantity <= 0:
                        continue
                    inventory[warehouse_id][resource] -= quantity
                    need -= quantity
                    line["remaining"] -= quantity
                    progress = True
                    allocations.append(
                        common.allocation_line(
                            line["shelter"],
                            warehouse_by_id[warehouse_id],
                            resource,
                            quantity,
                            route,
                        )
                    )
            if not progress:
                break

        for line in lines:
            if line["remaining"] > 0:
                unmet.append(
                    common.unmet_line(
                        line["shelter"],
                        resource,
                        line["required"],
                        line["required"] - line["remaining"],
                        _reason_for(line, resource, initial_stock, graph, payload),
                    )
                )

    common.validate_allocation_output(
        payload, common.initial_inventory(payload), allocations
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
        algorithm="PROPORTIONAL",
        processing_order=PROPORTIONAL_ORDER,
        extra={"solverStatus": "FEASIBLE"},
    )
