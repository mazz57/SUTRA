const test = require("node:test");
const assert = require("node:assert/strict");

const { approveRun } = require("../src/services/allocation.service");

test("approval changes only the review timestamp and preserves the first approval on retry", async () => {
  const runs = {};
  const row = { id: "run", status: "OPTIMAL", approvedAt: null, resultJson: { allocations: [] } };
  runs.updateMany = async ({ where, data }) => {
    assert.deepEqual(where, { id: row.id, approvedAt: null, status: { in: ["FEASIBLE", "OPTIMAL"] } });
    assert.deepEqual(Object.keys(data), ["approvedAt"]);
    if (!row.approvedAt) row.approvedAt = data.approvedAt;
  };
  runs.findUnique = async () => row;
  const timestamp = (await approveRun(row.id, runs)).approvedAt;
  assert.ok(timestamp instanceof Date);
  assert.equal((await approveRun(row.id, runs)).approvedAt, timestamp);
});

test("infeasible and missing runs cannot be approved", async () => {
  const runs = {};
  runs.updateMany = async () => ({ count: 0 });
  runs.findUnique = async ({ where }) =>
    where.id === "missing" ? null : { approvedAt: null, status: "INFEASIBLE" };
  await assert.rejects(approveRun("infeasible", runs), { code: "RUN_NOT_FEASIBLE" });
  await assert.rejects(approveRun("missing", runs), { code: "ALLOCATION_RUN_NOT_FOUND" });
});
