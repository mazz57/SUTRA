const { callOptimizer } = require("./optimizer.client");
const { prisma } = require("../config/database");
const { ApiError } = require("../utils/api-error");
const { isUniqueConstraintViolation } = require("../utils/db-errors");

async function assertDisaster(disasterId) {
  const disaster = await prisma.disaster.findUnique({ where: { id: disasterId } });
  if (!disaster) {
    throw new ApiError(404, "DISASTER_NOT_FOUND", "Disaster not found");
  }
  return disaster;
}

async function getNetwork(disasterId) {
  await assertDisaster(disasterId);
  const [nodes, edges] = await Promise.all([
    prisma.roadNode.findMany({ where: { disasterId }, orderBy: { name: "asc" } }),
    prisma.roadEdge.findMany({ where: { disasterId }, orderBy: { id: "asc" } }),
  ]);
  return {
    disasterId,
    nodeCount: nodes.length,
    edgeCount: edges.length,
    nodes,
    edges,
  };
}

async function createNode(disasterId, body) {
  await assertDisaster(disasterId);
  return prisma.roadNode.create({ data: { ...body, disasterId } });
}

async function createEdge(disasterId, body) {
  await assertDisaster(disasterId);

  if (body.sourceNodeId === body.destinationNodeId) {
    throw new ApiError(
      400,
      "ROAD_EDGE_SELF_LOOP",
      "A road edge cannot connect a node to itself",
    );
  }

  const [source, destination] = await Promise.all([
    prisma.roadNode.findUnique({ where: { id: body.sourceNodeId } }),
    prisma.roadNode.findUnique({ where: { id: body.destinationNodeId } }),
  ]);
  if (!source || !destination) {
    throw new ApiError(404, "ROAD_NODE_NOT_FOUND", "Source or destination road node not found");
  }
  if (source.disasterId !== disasterId || destination.disasterId !== disasterId) {
    throw new ApiError(
      400,
      "ROAD_NODE_WRONG_DISASTER",
      "Both road nodes must belong to this disaster",
    );
  }

  try {
    return await prisma.roadEdge.create({
      data: {
        disasterId,
        sourceNodeId: body.sourceNodeId,
        destinationNodeId: body.destinationNodeId,
        distanceKm: body.distanceKm,
        travelTimeMin: body.travelTimeMin,
        isAccessible: body.isAccessible !== false,
      },
    });
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      throw new ApiError(
        409,
        "ROAD_EDGE_EXISTS",
        "A road edge between these nodes already exists",
      );
    }
    throw error;
  }
}

async function updateEdge(id, body) {
  const edge = await prisma.roadEdge.findUnique({ where: { id } });
  if (!edge) {
    throw new ApiError(404, "ROAD_EDGE_NOT_FOUND", "Road edge not found");
  }
  return prisma.roadEdge.update({ where: { id }, data: body });
}

async function removeEdge(id) {
  const edge = await prisma.roadEdge.findUnique({ where: { id } });
  if (!edge) {
    throw new ApiError(404, "ROAD_EDGE_NOT_FOUND", "Road edge not found");
  }
  await prisma.roadEdge.delete({ where: { id } });
  return { id };
}

async function shortestRoute(disasterId, request) {
  const { nodes, edges } = await getNetwork(disasterId);
  try {
    return await callOptimizer("/route/shortest", { disasterId, nodes, edges, ...request });
  } catch (error) {
    if (["ROAD_GRAPH_EMPTY", "ROUTE_NODE_NOT_FOUND", "ROUTE_NOT_FOUND"].includes(error.code)) {
      throw new ApiError(422, error.code, error.message);
    }
    throw error;
  }
}

module.exports = { shortestRoute, getNetwork, createNode, createEdge, updateEdge, removeEdge };
