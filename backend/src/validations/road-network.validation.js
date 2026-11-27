const { z } = require("zod");
const { idParamSchema } = require("./common.validation");

const disasterParamsSchema = idParamSchema("disasterId");
const edgeParamsSchema = idParamSchema("id");

const roadNodeCreateSchema = z
  .object({
    name: z.string().min(1).max(150),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })
  .strict();

const roadEdgeCreateSchema = z
  .object({
    sourceNodeId: z.uuid(),
    destinationNodeId: z.uuid(),
    distanceKm: z.number().positive(),
    travelTimeMin: z.number().positive(),
    isAccessible: z.boolean().optional(),
  })
  .strict();

const roadEdgeUpdateSchema = z
  .object({
    isAccessible: z.boolean(),
  })
  .strict();

const shortestRouteSchema = z.object({
  sourceNodeId: z.uuid(),
  destinationNodeId: z.uuid(),
  weight: z.enum(["distanceKm", "travelTimeMin"]),
}).strict();

module.exports = {
  shortestRouteSchema,
  disasterParamsSchema,
  edgeParamsSchema,
  roadNodeCreateSchema,
  roadEdgeCreateSchema,
  roadEdgeUpdateSchema,
};
