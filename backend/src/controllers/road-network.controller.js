const roadNetworkService = require("../services/road-network.service");

async function getNetwork(req, res, next) {
  try {
    const data = await roadNetworkService.getNetwork(
      req.validated.params.disasterId,
    );
    res.status(200).json({ status: "success", data });
  } catch (error) {
    next(error);
  }
}

async function createNode(req, res, next) {
  try {
    const data = await roadNetworkService.createNode(
      req.validated.params.disasterId,
      req.validated.body,
    );
    res.status(201).json({ status: "success", data });
  } catch (error) {
    next(error);
  }
}

async function createEdge(req, res, next) {
  try {
    const data = await roadNetworkService.createEdge(
      req.validated.params.disasterId,
      req.validated.body,
    );
    res.status(201).json({ status: "success", data });
  } catch (error) {
    next(error);
  }
}

async function updateEdge(req, res, next) {
  try {
    const data = await roadNetworkService.updateEdge(
      req.validated.params.id,
      req.validated.body,
    );
    res.status(200).json({ status: "success", data });
  } catch (error) {
    next(error);
  }
}

async function removeEdge(req, res, next) {
  try {
    const data = await roadNetworkService.removeEdge(req.validated.params.id);
    res.status(200).json({ status: "success", data });
  } catch (error) {
    next(error);
  }
}

async function shortestRoute(req, res, next) {
  try {
    const data = await roadNetworkService.shortestRoute(req.validated.params.disasterId, req.validated.body);
    res.json({ status: "success", data });
  } catch (error) {
    next(error);
  }
}

module.exports = { shortestRoute, getNetwork, createNode, createEdge, updateEdge, removeEdge };
