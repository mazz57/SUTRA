from app.services import allocation_common as common

NEAREST_FIRST_ORDER = (
    "Demands are processed by priority (CRITICAL, HIGH, MEDIUM, LOW), then by "
    "larger requiredQuantity first, then resourceId and shelterId ascending. "
    "Warehouses are tried nearest-first by travel time, warehouse id as "
    "tie-breaker. The first shelter processed takes available stock."
)


def find_nearest_first_allocation(payload) -> dict:
    """Greedy nearest-first allocation proposal (calculation only).

    Nothing is persisted and no inventory is deducted from any source of
    truth; stock is decremented only in this local copy while the proposal
    is being built.
    """
    graph, usable_edges, excluded_edges, inventory = common.prepare_allocation(
        payload
    )

    allocations = []
    unmet = []
    skipped = []

    for shelter, demand in common.sorted_demands(payload):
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

        remaining = demand.requiredQuantity

        # Warehouses that currently hold stock of this resource.
        candidates = common.route_candidates(
            graph, payload, inventory, shelter, demand.resourceId
        )
        if not candidates:
            reason = common.REASON_NO_ROUTE if any(
                inventory[warehouse.id].get(demand.resourceId, 0) > 0
                for warehouse in payload.warehouses
            ) else common.REASON_NO_STOCK
            unmet.append(
                common.unmet_line(
                    shelter,
                    demand.resourceId,
                    demand.requiredQuantity,
                    0,
                    reason,
                )
            )
            continue

        for _, _, warehouse, route in candidates:
            available = inventory[warehouse.id].get(demand.resourceId, 0)
            quantity = min(remaining, available)
            if quantity <= 0:
                continue
            inventory[warehouse.id][demand.resourceId] = available - quantity
            remaining -= quantity
            allocations.append(
                common.allocation_line(
                    shelter, warehouse, demand.resourceId, quantity, route
                )
            )
            if remaining == 0:
                break

        if remaining > 0:
            unmet.append(
                common.unmet_line(
                    shelter,
                    demand.resourceId,
                    demand.requiredQuantity,
                    demand.requiredQuantity - remaining,
                    common.REASON_INSUFFICIENT,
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
        algorithm="NEAREST_FIRST",
        processing_order=NEAREST_FIRST_ORDER,
        extra={"solverStatus": "FEASIBLE"},
    )
