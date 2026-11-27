// Maps a warehouse or shelter to the road node that represents its location.
// The demo seed gives road nodes the same names as their warehouse/shelter, so
// an exact normalised name match is tried first; otherwise the nearest node is
// used when it is close enough. This keeps coordinates as the single source of
// geographic truth without adding a schema column.
function normalizeName(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function haversineKm(a, b) {
  const earthRadiusKm = 6371;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const deltaLat = toRadians(b.latitude - a.latitude);
  const deltaLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(h));
}

const MAX_FALLBACK_KM = 2;

function resolveRoadNode(entity, nodes) {
  const target = normalizeName(entity.name);
  const exact = nodes.find((node) => normalizeName(node.name) === target);
  if (exact) {
    return exact;
  }

  let nearest = null;
  let nearestDistance = Infinity;
  for (const node of nodes) {
    const distance = haversineKm(entity, node);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = node;
    }
  }
  if (nearest && nearestDistance <= MAX_FALLBACK_KM) {
    return nearest;
  }
  return null;
}

module.exports = { resolveRoadNode, haversineKm, normalizeName };
