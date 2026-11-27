const test = require("node:test");
const assert = require("node:assert/strict");

const {
  resolveRoadNode,
  haversineKm,
  normalizeName,
} = require("../src/utils/node-mapper");
const {
  allocationRunCreateSchema,
  allocationRunListQuerySchema,
  ALGORITHMS,
} = require("../src/validations/allocation.validation");
const {
  roadNodeCreateSchema,
  roadEdgeCreateSchema,
  roadEdgeUpdateSchema,
} = require("../src/validations/road-network.validation");

const UUID = "11111111-1111-4111-8111-111111111111";

test("node mapper normalises case and whitespace", () => {
  assert.equal(normalizeName("  North   Hub "), "north hub");
});

test("node mapper computes a plausible great-circle distance", () => {
  const distance = haversineKm(
    { latitude: 0, longitude: 0 },
    { latitude: 0, longitude: 1 },
  );
  assert.ok(Math.abs(distance - 111.19) < 0.5, `got ${distance}`);
});

test("node mapper prefers an exact normalised name match", () => {
  const entity = { name: "North Hub", latitude: 0, longitude: 0 };
  const nodes = [{ id: "far", name: "  north   HUB ", latitude: 20, longitude: 20 }];
  assert.equal(resolveRoadNode(entity, nodes).id, "far");
});

test("node mapper falls back to the nearest node within 2 km", () => {
  const entity = { name: "Unnamed Depot", latitude: 0.001, longitude: 0.001 };
  const nodes = [
    { id: "near", name: "Something Else", latitude: 0, longitude: 0 },
    { id: "far", name: "Another", latitude: 5, longitude: 5 },
  ];
  assert.equal(resolveRoadNode(entity, nodes).id, "near");
});

test("node mapper returns null when the nearest node is too far", () => {
  const entity = { name: "Isolated", latitude: 0.1, longitude: 0.1 };
  const nodes = [{ id: "distant", name: "Elsewhere", latitude: 0, longitude: 0 }];
  assert.equal(resolveRoadNode(entity, nodes), null);
});

test("allocation run accepts a known algorithm", () => {
  for (const algorithm of ALGORITHMS) {
    assert.equal(allocationRunCreateSchema.parse({ algorithm }).algorithm, algorithm);
  }
});

test("allocation run rejects an unknown algorithm", () => {
  assert.throws(() => allocationRunCreateSchema.parse({ algorithm: "GENETIC" }));
});

test("allocation run rejects unknown fields", () => {
  assert.throws(() =>
    allocationRunCreateSchema.parse({ algorithm: "CP_SAT", deductInventory: true }),
  );
});

test("allocation run list query applies pagination defaults", () => {
  const parsed = allocationRunListQuerySchema.parse({});
  assert.equal(parsed.page, 1);
  assert.equal(parsed.limit, 10);
});

test("road node create enforces coordinate bounds", () => {
  assert.throws(() =>
    roadNodeCreateSchema.parse({ name: "Bad", latitude: 91, longitude: 0 }),
  );
});

test("road edge create requires positive distance and travel time", () => {
  assert.throws(() =>
    roadEdgeCreateSchema.parse({
      sourceNodeId: UUID,
      destinationNodeId: "22222222-2222-4222-8222-222222222222",
      distanceKm: 0,
      travelTimeMin: 10,
    }),
  );
});

test("road edge update only allows accessibility flips", () => {
  assert.deepEqual(roadEdgeUpdateSchema.parse({ isAccessible: false }), {
    isAccessible: false,
  });
  assert.throws(() => roadEdgeUpdateSchema.parse({ distanceKm: 3 }));
});
