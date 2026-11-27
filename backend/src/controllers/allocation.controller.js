const allocationService = require("../services/allocation.service");

async function createRun(req, res, next) {
  try {
    const result = await allocationService.createRun(
      req.validated.params.disasterId,
      req.validated.body.algorithm,
    );
    res.status(201).json({ status: "success", data: result });
  } catch (error) {
    next(error);
  }
}

async function listRuns(req, res, next) {
  try {
    const result = await allocationService.listRuns(
      req.validated.params.disasterId,
      req.validated.query,
    );
    res.status(200).json({ status: "success", ...result });
  } catch (error) {
    next(error);
  }
}

async function getRun(req, res, next) {
  try {
    const data = await allocationService.getRun(req.validated.params.id);
    res.status(200).json({ status: "success", data });
  } catch (error) {
    next(error);
  }
}

async function compare(req, res, next) {
  try {
    const data = await allocationService.compareAlgorithms(
      req.validated.params.disasterId,
    );
    res.status(200).json({ status: "success", data });
  } catch (error) {
    next(error);
  }
}

async function approveRun(req, res, next) {
  try {
    const data = await allocationService.approveRun(req.validated.params.id);
    res.json({ status: "success", data });
  } catch (error) {
    next(error);
  }
}

module.exports = { approveRun, createRun, listRuns, getRun, compare };
