import networkx as nx

from app.core.errors import AppError
from app.services.road_graph_service import build_routable_digraph


def compute_shortest_path(graph, source_id, target_id, weight):
    """Reusable Dijkstra shortest path on an already-validated graph.

    Returns a route dict (node path, edge path, totals) or None when either
    node is missing from the graph or no directed path exists. Raising and
    HTTP error mapping stays with the calling endpoint.
    """
    if source_id not in graph or target_id not in graph:
        return None

    if source_id == target_id:
        return {
            "nodePath": [source_id],
            "edgePath": [],
            "totalDistanceKm": 0,
            "totalTravelTimeMin": 0,
            "edgeCount": 0,
        }

    try:
        node_path = nx.shortest_path(graph, source=source_id, target=target_id, weight=weight)
    except nx.NetworkXNoPath:
        return None

    edge_path = []
    for source, destination in zip(node_path, node_path[1:]):
        attrs = graph[source][destination]
        edge_path.append(
            {
                "id": attrs["edgeId"],
                "sourceNodeId": source,
                "destinationNodeId": destination,
                "distanceKm": attrs["distanceKm"],
                "travelTimeMin": attrs["travelTimeMin"],
            }
        )

    return {
        "nodePath": node_path,
        "edgePath": edge_path,
        "totalDistanceKm": round(sum(edge["distanceKm"] for edge in edge_path), 6),
        "totalTravelTimeMin": round(
            sum(edge["travelTimeMin"] for edge in edge_path), 6
        ),
        "edgeCount": len(edge_path),
    }


def find_shortest_route(payload) -> dict:
    """Dijkstra shortest path on the disaster's routable directed graph.

    Reuses the shared graph construction so routing never sees inaccessible
    edges and always respects edge direction.
    """
    graph, _, _ = build_routable_digraph(payload)

    if graph.number_of_nodes() == 0:
        raise AppError(
            422,
            "ROAD_GRAPH_EMPTY",
            "No road network data exists for this disaster; no route can be computed",
        )

    route = compute_shortest_path(
        graph, payload.sourceNodeId, payload.destinationNodeId, payload.weight
    )
    if route is None:
        missing = [
            node_id
            for node_id in (payload.sourceNodeId, payload.destinationNodeId)
            if node_id not in graph
        ]
        if missing:
            raise AppError(
                422,
                "ROUTE_NODE_NOT_FOUND",
                "Node(s) not present in the road network: " + ", ".join(missing),
            )
        raise AppError(
            422,
            "ROUTE_NOT_FOUND",
            f"No directed route exists from {payload.sourceNodeId} "
            f"to {payload.destinationNodeId}",
        )

    data = {
        "disasterId": payload.disasterId,
        "sourceNodeId": payload.sourceNodeId,
        "destinationNodeId": payload.destinationNodeId,
        "weight": payload.weight,
        **route,
    }
    if payload.sourceNodeId == payload.destinationNodeId:
        data["message"] = "Source and destination are the same node"

    return {"status": "ok", "data": data}
