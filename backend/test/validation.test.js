const test = require("node:test");
const assert = require("node:assert/strict");

const {
  disasterCreateSchema,
  disasterUpdateSchema,
  disasterListQuerySchema,
  disasterParamsSchema,
} = require("../src/validations/disaster.validation");
const {
  shelterCreateSchema,
  shelterListQuerySchema,
} = require("../src/validations/shelter.validation");
const {
  idParamSchema,
  paginatedQuerySchema,
} = require("../src/validations/common.validation");
const {
  isForeignKeyViolation,
  isUniqueConstraintViolation,
} = require("../src/utils/db-errors");

const UUID = "11111111-1111-4111-8111-111111111111";

test("disaster create accepts a valid payload", () => {
  const parsed = disasterCreateSchema.parse({
    name: "Coastal Flood",
    disasterType: "FLOOD",
    location: "Demo Coast",
  });
  assert.equal(parsed.name, "Coastal Flood");
});

test("disaster create rejects missing required fields", () => {
  assert.throws(() => disasterCreateSchema.parse({ name: "Only name" }));
});

test("disaster create rejects unknown fields", () => {
  assert.throws(() =>
    disasterCreateSchema.parse({
      name: "Flood",
      disasterType: "FLOOD",
      location: "Coast",
      injected: true,
    }),
  );
});

test("disaster create rejects an invalid status", () => {
  assert.throws(() =>
    disasterCreateSchema.parse({
      name: "Flood",
      disasterType: "FLOOD",
      location: "Coast",
      status: "ARCHIVED",
    }),
  );
});

test("disaster update is partial", () => {
  assert.deepEqual(disasterUpdateSchema.parse({}), {});
  assert.equal(disasterUpdateSchema.parse({ status: "CLOSED" }).status, "CLOSED");
});

test("disaster list query applies pagination defaults and coercion", () => {
  const defaults = disasterListQuerySchema.parse({});
  assert.equal(defaults.page, 1);
  assert.equal(defaults.limit, 10);

  const coerced = disasterListQuerySchema.parse({ page: "2", limit: "25" });
  assert.equal(coerced.page, 2);
  assert.equal(coerced.limit, 25);
});

test("disaster list query rejects an out-of-range limit", () => {
  assert.throws(() => disasterListQuerySchema.parse({ limit: "51" }));
  assert.throws(() => disasterListQuerySchema.parse({ page: "0" }));
});

test("disaster params require a UUID", () => {
  assert.equal(disasterParamsSchema.parse({ id: UUID }).id, UUID);
  assert.throws(() => disasterParamsSchema.parse({ id: "not-a-uuid" }));
});

test("shelter create enforces coordinate bounds", () => {
  const valid = {
    name: "Shelter",
    latitude: 21.5,
    longitude: 86.9,
    capacity: 100,
  };
  assert.equal(shelterCreateSchema.parse(valid).latitude, 21.5);
  assert.throws(() => shelterCreateSchema.parse({ ...valid, latitude: 91 }));
  assert.throws(() => shelterCreateSchema.parse({ ...valid, longitude: -181 }));
});

test("shelter create requires an integer capacity", () => {
  assert.throws(() =>
    shelterCreateSchema.parse({
      name: "Shelter",
      latitude: 0,
      longitude: 0,
      capacity: 10.5,
    }),
  );
});

test("shelter list query filters by disaster UUID", () => {
  assert.equal(
    shelterListQuerySchema.parse({ disasterId: UUID }).disasterId,
    UUID,
  );
  assert.throws(() => shelterListQuerySchema.parse({ disasterId: "bad" }));
});

test("common id param schema rejects extra keys", () => {
  assert.equal(idParamSchema("id").parse({ id: UUID }).id, UUID);
  assert.throws(() => idParamSchema("id").parse({ id: UUID, extra: 1 }));
});

test("common paginated query schema caps the limit", () => {
  assert.equal(paginatedQuerySchema().parse({ limit: "50" }).limit, 50);
  assert.throws(() => paginatedQuerySchema().parse({ limit: "51" }));
});

test("db errors: foreign key violations are detected", () => {
  assert.equal(isForeignKeyViolation({ code: "P2003", message: "" }), true);
  assert.equal(
    isForeignKeyViolation({
      code: "Unknown",
      message:
        'update or delete on table "Shelter" violates foreign key constraint',
    }),
    true,
  );
  assert.equal(
    isForeignKeyViolation({
      code: "Unknown",
      message: 'violates RESTRICT setting of foreign key constraint',
    }),
    true,
  );
  assert.equal(isForeignKeyViolation({ code: "P2025", message: "not found" }), false);
});

test("db errors: unique constraint violations are detected", () => {
  assert.equal(isUniqueConstraintViolation({ code: "P2002" }), true);
  assert.equal(isUniqueConstraintViolation({ code: "P2003" }), false);
});
