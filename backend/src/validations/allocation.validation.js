const { z } = require("zod");
const { idParamSchema, paginatedQuerySchema } = require("./common.validation");

const ALGORITHMS = ["NEAREST_FIRST", "PROPORTIONAL", "CP_SAT"];

const disasterParamsSchema = idParamSchema("disasterId");
const allocationRunParamsSchema = idParamSchema("id");

const allocationRunCreateSchema = z
  .object({
    algorithm: z.enum(ALGORITHMS),
  })
  .strict();

const allocationRunListQuerySchema = paginatedQuerySchema();

module.exports = {
  ALGORITHMS,
  disasterParamsSchema,
  allocationRunParamsSchema,
  allocationRunCreateSchema,
  allocationRunListQuerySchema,
};
