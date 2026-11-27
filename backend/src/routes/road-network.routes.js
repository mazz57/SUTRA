const { Router } = require("express");

const roadNetworkController = require("../controllers/road-network.controller");
const { validate } = require("../middleware/validate.middleware");
const {
  disasterParamsSchema,
  edgeParamsSchema,
  shortestRouteSchema,
  roadNodeCreateSchema,
  roadEdgeCreateSchema,
  roadEdgeUpdateSchema,
} = require("../validations/road-network.validation");

const router = Router();

router.get(
  "/disasters/:disasterId/road-network",
  validate(disasterParamsSchema, "params"),
  roadNetworkController.getNetwork,
);

router.post(
  "/disasters/:disasterId/road-nodes",
  validate(disasterParamsSchema, "params"),
  validate(roadNodeCreateSchema, "body"),
  roadNetworkController.createNode,
);

router.post(
  "/disasters/:disasterId/road-edges",
  validate(disasterParamsSchema, "params"),
  validate(roadEdgeCreateSchema, "body"),
  roadNetworkController.createEdge,
);

// Road closure simulation: flip isAccessible, then reoptimise.
router.patch(
  "/road-edges/:id",
  validate(edgeParamsSchema, "params"),
  validate(roadEdgeUpdateSchema, "body"),
  roadNetworkController.updateEdge,
);

router.delete(
  "/road-edges/:id",
  validate(edgeParamsSchema, "params"),
  roadNetworkController.removeEdge,
);

router.post("/disasters/:disasterId/shortest-route",
  validate(disasterParamsSchema, "params"),
  validate(shortestRouteSchema, "body"),
  roadNetworkController.shortestRoute,
);

module.exports = router;
