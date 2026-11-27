const { ApiError } = require("../utils/api-error");

function validatePlan(payload, algorithm, plan) {
  function check(valid) {
    if (!valid) throw new ApiError(502, "OPTIMIZER_INVALID_RESPONSE", "Returned plan does not match the planning input");
  }
  check(plan?.algorithm === algorithm && plan.disasterId === payload.disasterId);
  check(["OPTIMAL", "FEASIBLE", "INFEASIBLE", "UNKNOWN"].includes(plan.solverStatus));
  check(Array.isArray(plan.allocations) && Array.isArray(plan.unmet) && Array.isArray(plan.skipped));
  const stock = new Map();
  const demand = new Map();
  const anchors = new Map();
  const edges = new Map(payload.edges.map(e => [e.id, e]));
  let required = 0, allocated = 0, unmet = 0, skipped = 0;
  for (const w of payload.warehouses) {
    anchors.set(w.id, w.nodeId);
    for (const item of w.inventory) stock.set(w.id + item.resourceId, item.availableQuantity);
  }
  for (const s of payload.shelters) {
    anchors.set(s.id, s.nodeId);
    for (const item of s.demands) {
      demand.set(s.id + item.resourceId, { ...item, remaining: item.requiredQuantity });
      required += item.requiredQuantity;
    }
  }
  for (const line of plan.allocations) {
    const quantity = line?.allocatedQuantity;
    check(Number.isSafeInteger(quantity) && quantity > 0);
    const key = line.warehouseId + line.resourceId;
    const item = demand.get(line.shelterId + line.resourceId);
    check(stock.get(key) >= quantity && item?.isVerified && item.remaining >= quantity);
    const path = line.routeNodePath;
    check(Array.isArray(path) && path.length && path[0] === anchors.get(line.warehouseId) && path.at(-1) === anchors.get(line.shelterId));
    check(Array.isArray(line.routeEdgeIds) && line.routeEdgeIds.length === path.length - 1);
    let distance = 0, minutes = 0;
    line.routeEdgeIds.forEach((id, index) => {
      const edge = edges.get(id);
      check(edge?.isAccessible && edge.sourceNodeId === path[index] && edge.destinationNodeId === path[index + 1]);
      distance += edge.distanceKm;
      minutes += edge.travelTimeMin;
    });
    check(Number.isFinite(line.routeDistanceKm) && Math.abs(line.routeDistanceKm - distance) <= 0.000001);
    check(Number.isFinite(line.routeTravelTimeMin) && Math.abs(line.routeTravelTimeMin - minutes) <= 0.000001);
    stock.set(key, stock.get(key) - quantity);
    item.remaining -= quantity;
    allocated += quantity;
  }
  for (const line of plan.unmet) {
    const item = demand.get(line?.shelterId + line?.resourceId);
    check(item?.isVerified && item.remaining > 0 && line.requiredQuantity === item.requiredQuantity &&
      line.unmetQuantity === item.remaining && line.fulfilledQuantity === item.requiredQuantity - item.remaining);
    check(["NO_STOCK_AVAILABLE", "NO_REACHABLE_WAREHOUSE", "INSUFFICIENT_TOTAL_STOCK"].includes(line.reason));
    unmet += item.remaining;
    item.remaining = 0;
  }
  for (const line of plan.skipped) {
    const item = demand.get(line?.shelterId + line?.resourceId);
    check(item && !item.isVerified && item.remaining > 0 && line.requiredQuantity === item.remaining && line.reason === "DEMAND_UNVERIFIED");
    skipped += item.remaining;
    item.remaining = 0;
  }
  check(required === allocated + unmet + skipped && plan.summary?.totalRequiredQuantity === required &&
    plan.summary.totalAllocatedQuantity === allocated && plan.summary.totalUnmetQuantity === unmet &&
    plan.summary.totalSkippedQuantity === skipped);
}

module.exports = { validatePlan };
