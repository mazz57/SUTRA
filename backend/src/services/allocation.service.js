const { prisma } = require("../config/database");
const { ApiError } = require("../utils/api-error");
const { callOptimizer } = require("./optimizer.client");
const { resolveRoadNode } = require("../utils/node-mapper");

const ALGORITHM_PATHS = {
  NEAREST_FIRST: "/allocation/nearest-first",
  PROPORTIONAL: "/allocation/proportional",
  CP_SAT: "/allocation/cpsat",
};

const { validatePlan } = require("../validations/plan-result");

function fulfilmentPercent(summary) {
  const verifiedRequired =
    summary.totalRequiredQuantity - summary.totalSkippedQuantity;
  if (!verifiedRequired) {
    return 0;
  }
  return Math.round((summary.totalAllocatedQuantity / verifiedRequired) * 10000) / 100;
}

async function assertDisaster(disasterId) {
  const disaster = await prisma.disaster.findUnique({ where: { id: disasterId } });
  if (!disaster) {
    throw new ApiError(404, "DISASTER_NOT_FOUND", "Disaster not found");
  }
  return disaster;
}

async function buildOptimizerPayload(disasterId) {
  await assertDisaster(disasterId);

  const [nodes, edges, warehouses, shelters] = await Promise.all([
    prisma.roadNode.findMany({ where: { disasterId } }),
    prisma.roadEdge.findMany({ where: { disasterId } }),
    prisma.warehouse.findMany({
      where: { disasterId, isActive: true },
      include: { inventory: true },
      orderBy: { name: "asc" },
    }),
    prisma.shelter.findMany({
      where: { disasterId, isActive: true },
      include: { demands: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const unmapped = [];
  const warehousePayload = warehouses.map((warehouse) => {
    const node = resolveRoadNode(warehouse, nodes);
    if (!node) {
      unmapped.push({ type: "warehouse", id: warehouse.id, name: warehouse.name });
    }
    return {
      id: warehouse.id,
      name: warehouse.name,
      nodeId: node ? node.id : null,
      inventory: warehouse.inventory.map((item) => ({
        resourceId: item.resourceId,
        availableQuantity: item.availableQuantity,
      })),
    };
  });

  const shelterPayload = shelters.map((shelter) => {
    const node = resolveRoadNode(shelter, nodes);
    if (!node) {
      unmapped.push({ type: "shelter", id: shelter.id, name: shelter.name });
    }
    return {
      id: shelter.id,
      name: shelter.name,
      nodeId: node ? node.id : null,
      demands: shelter.demands.map((demand) => ({
        resourceId: demand.resourceId,
        requiredQuantity: demand.requiredQuantity,
        priority: demand.priority,
        isVerified: demand.isVerified,
      })),
    };
  });

  if (unmapped.length > 0) {
    throw new ApiError(
      409,
      "ROAD_NODE_UNMAPPED",
      "Some warehouses or shelters could not be mapped to a road node",
      unmapped,
    );
  }

  return {
    disasterId,
    nodes: nodes.map((node) => ({
      id: node.id,
      name: node.name,
      latitude: node.latitude,
      longitude: node.longitude,
    })),
    edges: edges.map((edge) => ({
      id: edge.id,
      sourceNodeId: edge.sourceNodeId,
      destinationNodeId: edge.destinationNodeId,
      distanceKm: edge.distanceKm,
      travelTimeMin: edge.travelTimeMin,
      isAccessible: edge.isAccessible,
    })),
    warehouses: warehousePayload,
    shelters: shelterPayload,
  };
}

async function createRun(disasterId, algorithm) {
  const path = ALGORITHM_PATHS[algorithm];
  if (!path) {
    throw new ApiError(400, "ALGORITHM_NOT_SUPPORTED", "Unsupported algorithm");
  }

  const payload = await buildOptimizerPayload(disasterId);
  const plan = await callOptimizer(path, payload);

  validatePlan(payload, algorithm, plan);
  plan.roadNodeNames = Object.fromEntries(payload.nodes.map(node => [node.id, node.name]));

  const status = plan.solverStatus;
  const objectiveValue =
    typeof plan.objectiveValue === "number"
      ? plan.objectiveValue
      : fulfilmentPercent(plan.summary);
  const executionTimeMs = Number.isInteger(plan.executionTimeMs)
    ? plan.executionTimeMs
    : null;

  const run = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Disaster" WHERE "id" = ${disasterId} FOR UPDATE`;
    const latest = await tx.allocationRun.findFirst({
      where: { disasterId },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    const version = (latest ? latest.version : 0) + 1;

    const created = await tx.allocationRun.create({
      data: {
        disasterId,
        version,
        algorithm,
        status,
        objectiveValue,
        executionTimeMs,
        resultJson: plan,
      },
    });

    if (plan.allocations.length > 0) {
      await tx.allocationLine.createMany({
        data: plan.allocations.map((allocation) => ({
          allocationRunId: created.id,
          warehouseId: allocation.warehouseId,
          shelterId: allocation.shelterId,
          resourceId: allocation.resourceId,
          allocatedQuantity: allocation.allocatedQuantity,
          routeDistanceKm: allocation.routeDistanceKm,
        })),
      });
    }

    return created;
  }, { maxWait: 15000, timeout: 30000 });

  return { run, plan };
}

async function listRuns(disasterId, { page, limit }) {
  await assertDisaster(disasterId);

  const [total, data] = await prisma.$transaction([
    prisma.allocationRun.count({ where: { disasterId } }),
    prisma.allocationRun.findMany({
      where: { disasterId },
      orderBy: { version: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { allocations: true },
    }),
  ]);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getRun(id) {
  const run = await prisma.allocationRun.findUnique({
    where: { id },
    include: { allocations: true },
  });
  if (!run) {
    throw new ApiError(404, "ALLOCATION_RUN_NOT_FOUND", "Allocation run not found");
  }
  return run;
}

async function compareAlgorithms(disasterId) {
  const payload = await buildOptimizerPayload(disasterId);
  return callOptimizer("/allocation/compare", payload);
}

async function approveRun(id, runs = prisma.allocationRun) {
  await runs.updateMany({
    where: { id, approvedAt: null, status: { in: ["FEASIBLE", "OPTIMAL"] } },
    data: { approvedAt: new Date() },
  });
  const run = await runs.findUnique({ where: { id }, include: { allocations: true } });
  if (!run) throw new ApiError(404, "ALLOCATION_RUN_NOT_FOUND", "Allocation run not found");
  if (!run.approvedAt) {
    throw new ApiError(409, "RUN_NOT_FEASIBLE", "Only feasible plans can be approved");
  }
  return run;
}

module.exports = {
  approveRun,
  buildOptimizerPayload,
  createRun,
  listRuns,
  getRun,
  compareAlgorithms,
};
