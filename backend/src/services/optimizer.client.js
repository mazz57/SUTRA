const { ApiError } = require("../utils/api-error");

const OPTIMIZER_URL = (
  process.env.OPTIMIZER_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
const OPTIMIZER_TIMEOUT_MS = Number(process.env.OPTIMIZER_TIMEOUT_MS || 20000);

// Express is the only service the frontend talks to. It forwards validated
// allocation input to the stateless Python optimizer and never lets the
// frontend call Python directly.
async function callOptimizer(path, payload) {
  let response;
  try {
    response = await fetch(`${OPTIMIZER_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(OPTIMIZER_TIMEOUT_MS),
    });
  } catch (error) {
    throw new ApiError(
      503,
      "OPTIMIZER_UNAVAILABLE",
      `Optimisation service is unavailable at ${OPTIMIZER_URL}`,
      { reason: error.name },
    );
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const code = body && body.error ? body.error.code : "OPTIMIZER_ERROR";
    const message =
      body && body.error
        ? body.error.message
        : `Optimisation service responded with status ${response.status}`;
    throw new ApiError(502, code, message);
  }

  if (!body || body.status !== "ok" || !body.data) {
    throw new ApiError(
      502,
      "OPTIMIZER_INVALID_RESPONSE",
      "Optimisation service returned an unexpected response",
    );
  }

  return body.data;
}

module.exports = { callOptimizer, OPTIMIZER_URL };
