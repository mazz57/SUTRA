const { Router } = require("express");

const allocationController = require("../controllers/allocation.controller");
const { validate } = require("../middleware/validate.middleware");
const {
  disasterParamsSchema,
  allocationRunParamsSchema,
  allocationRunCreateSchema,
  allocationRunListQuerySchema,
} = require("../validations/allocation.validation");

const router = Router();

router.post(
  "/disasters/:disasterId/allocation-runs",
  validate(disasterParamsSchema, "params"),
  validate(allocationRunCreateSchema, "body"),
  allocationController.createRun,
);

router.get(
  "/disasters/:disasterId/allocation-runs",
  validate(disasterParamsSchema, "params"),
  validate(allocationRunListQuerySchema, "query"),
  allocationController.listRuns,
);

// Read-only comparison of all algorithms on the current scenario.
router.post(
  "/disasters/:disasterId/allocation-compare",
  validate(disasterParamsSchema, "params"),
  allocationController.compare,
);

router.get(
  "/allocation-runs/:id",
  validate(allocationRunParamsSchema, "params"),
  allocationController.getRun,
);

router.post("/allocation-runs/:id/approve",
  validate(allocationRunParamsSchema, "params"),
  allocationController.approveRun,
);

module.exports = router;
