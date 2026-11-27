const test = require("node:test");
const assert = require("node:assert/strict");
const { validatePlan } = require("../src/validations/plan-result");

const input = {
  disasterId: "d",
  warehouses: [{ id: "w", nodeId: "a", inventory: [{ resourceId: "rice", availableQuantity: 4 }] }],
  shelters: [{ id: "s", nodeId: "b", demands: [{ resourceId: "rice", requiredQuantity: 5, isVerified: true }] }],
  edges: [{ id: "road", sourceNodeId: "a", destinationNodeId: "b", isAccessible: true, distanceKm: 1, travelTimeMin: 2 }],
};
const plan = {
  disasterId: "d", algorithm: "CP_SAT", solverStatus: "OPTIMAL",
  allocations: [{ warehouseId: "w", shelterId: "s", resourceId: "rice", allocatedQuantity: 4,
    routeNodePath: ["a", "b"], routeEdgeIds: ["road"], routeDistanceKm: 1, routeTravelTimeMin: 2 }],
  unmet: [{ shelterId: "s", resourceId: "rice", requiredQuantity: 5, fulfilledQuantity: 4, unmetQuantity: 1, reason: "INSUFFICIENT_TOTAL_STOCK" }],
  skipped: [], summary: { totalRequiredQuantity: 5, totalAllocatedQuantity: 4, totalUnmetQuantity: 1, totalSkippedQuantity: 0 },
};
test("a feasible plan accounts for all demanded units", () => validatePlan(input, "CP_SAT", plan));

for (const [name, change] of [
  ["over-dispatch", (_, p) => p.allocations[0].allocatedQuantity++],
  ["negative quantities", (_, p) => { p.allocations[0].allocatedQuantity = -1; }],
  ["blocked route", i => { i.edges[0].isAccessible = false; }],
  ["reversed route", (_, p) => p.allocations[0].routeNodePath.reverse()],
  ["mixed resources", (_, p) => { p.allocations[0].resourceId = "water"; }],
  ["missing shortfall", (_, p) => p.unmet.pop()],
  ["false totals", (_, p) => p.summary.totalAllocatedQuantity++],
]) {
  test("rejects " + name, () => {
    const scenario = structuredClone(input), result = structuredClone(plan);
    change(scenario, result);
    assert.throws(() => validatePlan(scenario, "CP_SAT", result), { code: "OPTIMIZER_INVALID_RESPONSE" });
  });
}
