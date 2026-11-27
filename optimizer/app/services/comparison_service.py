from app.services import allocation_service, cpsat_service, proportional_service

COMPARISON_ORDER = ["NEAREST_FIRST", "PROPORTIONAL", "CP_SAT"]


def _entry(result) -> dict:
    data = result["data"]
    summary = data["summary"]
    verified_required = (
        summary["totalRequiredQuantity"] - summary["totalSkippedQuantity"]
    )
    fulfilment = (
        round(summary["totalAllocatedQuantity"] / verified_required * 100, 2)
        if verified_required
        else 0.0
    )
    return {
        "algorithm": data["algorithm"],
        "solverStatus": data.get("solverStatus", "UNKNOWN"),
        "totalAllocatedQuantity": summary["totalAllocatedQuantity"],
        "totalUnmetQuantity": summary["totalUnmetQuantity"],
        "totalSkippedQuantity": summary["totalSkippedQuantity"],
        "fulfilmentPercent": fulfilment,
        "executionTimeMs": data.get("executionTimeMs"),
        "objectiveValue": data.get("objectiveValue"),
        "perResource": summary["perResource"],
    }


def compare_algorithms(payload) -> dict:
    """Run every allocation algorithm on the same input and compare them."""
    results = [
        allocation_service.find_nearest_first_allocation(payload),
        proportional_service.find_proportional_allocation(payload),
        cpsat_service.find_cpsat_allocation(payload),
    ]
    entries = [_entry(result) for result in results]

    best_allocated = max(entry["totalAllocatedQuantity"] for entry in entries)
    best = [
        entry["algorithm"]
        for entry in entries
        if entry["totalAllocatedQuantity"] == best_allocated
    ]

    return {
        "status": "ok",
        "data": {
            "disasterId": payload.disasterId,
            "algorithms": entries,
            "bestByAllocatedQuantity": best,
            "comparisonOrder": COMPARISON_ORDER,
        },
    }
