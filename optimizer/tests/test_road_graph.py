from tests.fixtures.demo_road_network import DEMO_EDGES, DEMO_NODES, demo_request


def post_graph(client, payload):
    return client.post("/graph/build", json=payload)


def post_route(client, payload):
    return client.post("/route/shortest", json=payload)


def route_request(**overrides):
    request = demo_request()
    request.update(
        {
            "sourceNodeId": "wh-central",
            "destinationNodeId": "sh-coastal",
            "weight": "distanceKm",
        }
    )
    request.update(overrides)
    return request


def test_health_endpoint_still_works(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


class TestDemoScenario:
    def test_demo_graph_expected_counts(self, client):
        response = post_graph(client, demo_request())
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "ok"
        graph = body["data"]["graph"]
        assert graph["nodeCount"] == len(DEMO_NODES)  # 9 expected nodes
        assert graph["usableEdgeCount"] == 20
        assert graph["excludedEdgeCount"] == 2
        assert graph["connectedComponents"] == 1
        assert graph["componentSizes"] == [9]
        assert graph["isolatedNodeCount"] == 0

    def test_flooded_edges_excluded_with_reason(self, client):
        body = post_graph(client, demo_request()).json()
        excluded = body["data"]["excludedEdges"]
        assert {edge["id"] for edge in excluded} == {"e05", "e06"}
        assert all(edge["reason"] == "EDGE_INACCESSIBLE" for edge in excluded)
        usable_ids = {edge["id"] for edge in body["data"]["usableEdges"]}
        assert not ({"e05", "e06"} & usable_ids)

    def test_usable_edges_preserve_attributes(self, client):
        body = post_graph(client, demo_request()).json()
        usable = {edge["id"]: edge for edge in body["data"]["usableEdges"]}
        assert usable["e01"] == {
            "id": "e01",
            "sourceNodeId": "wh-central",
            "destinationNodeId": "sh-hall",
            "distanceKm": 9.2,
            "travelTimeMin": 15,
        }


class TestDirectionality:
    def test_directed_edge_stays_one_way(self, client):
        # Only one direction between node-a and node-b is supplied.
        payload = {
            "disasterId": "d1",
            "nodes": [
                {"id": "node-a", "name": "A", "latitude": 0.0, "longitude": 0.0},
                {"id": "node-b", "name": "B", "latitude": 0.1, "longitude": 0.1},
            ],
            "edges": [
                {
                    "id": "edge-1",
                    "sourceNodeId": "node-a",
                    "destinationNodeId": "node-b",
                    "distanceKm": 5.0,
                    "travelTimeMin": 10.0,
                }
            ],
        }
        body = post_graph(client, payload).json()
        usable = body["data"]["usableEdges"]
        assert len(usable) == 1
        assert usable[0]["sourceNodeId"] == "node-a"
        assert usable[0]["destinationNodeId"] == "node-b"

    def test_reversed_pair_are_two_distinct_edges(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [
                {"id": "node-a", "name": "A", "latitude": 0.0, "longitude": 0.0},
                {"id": "node-b", "name": "B", "latitude": 0.1, "longitude": 0.1},
            ],
            "edges": [
                {
                    "id": "edge-1",
                    "sourceNodeId": "node-a",
                    "destinationNodeId": "node-b",
                    "distanceKm": 5.0,
                    "travelTimeMin": 10.0,
                },
                {
                    "id": "edge-2",
                    "sourceNodeId": "node-b",
                    "destinationNodeId": "node-a",
                    "distanceKm": 5.5,
                    "travelTimeMin": 11.0,
                },
            ],
        }
        body = post_graph(client, payload).json()
        assert body["data"]["graph"]["usableEdgeCount"] == 2


class TestInvalidData:
    def test_unknown_edge_endpoint_rejected(self, client):
        payload = demo_request()
        payload["edges"] = payload["edges"] + [
            {
                "id": "e-bad",
                "sourceNodeId": "wh-central",
                "destinationNodeId": "ghost-node",
                "distanceKm": 1.0,
                "travelTimeMin": 1.0,
            }
        ]
        response = post_graph(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "ROAD_EDGE_UNKNOWN_ENDPOINT"

    def test_duplicate_edge_rejected(self, client):
        payload = demo_request()
        payload["edges"] = payload["edges"] + [dict(payload["edges"][0])]
        response = post_graph(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "ROAD_EDGE_DUPLICATE"

    def test_self_loop_rejected(self, client):
        payload = demo_request()
        payload["edges"] = payload["edges"] + [
            {
                "id": "e-loop",
                "sourceNodeId": "wh-central",
                "destinationNodeId": "wh-central",
                "distanceKm": 1.0,
                "travelTimeMin": 1.0,
            }
        ]
        response = post_graph(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "ROAD_EDGE_SELF_LOOP"

    def test_duplicate_node_rejected(self, client):
        payload = demo_request()
        payload["nodes"] = payload["nodes"] + [dict(payload["nodes"][0])]
        response = post_graph(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "ROAD_NODE_DUPLICATE"

    def test_non_positive_distance_rejected(self, client):
        payload = demo_request()
        payload["edges"] = [dict(payload["edges"][0], distanceKm=0)]
        response = post_graph(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"

    def test_missing_field_rejected(self, client):
        payload = demo_request()
        del payload["edges"][0]["distanceKm"]
        response = post_graph(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"


class TestEmptyNetwork:
    def test_empty_road_network_returns_clear_response(self, client):
        payload = {"disasterId": "d1", "nodes": [], "edges": []}
        response = post_graph(client, payload)
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "ok"
        assert body["data"]["graph"]["nodeCount"] == 0
        assert body["data"]["graph"]["usableEdgeCount"] == 0
        assert body["data"]["message"] == (
            "No road network data exists for this disaster; the graph is empty"
        )

    def test_missing_disaster_id_rejected(self, client):
        response = post_graph(client, {"nodes": [], "edges": []})
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"


class TestDisconnectedNetwork:
    def test_isolated_nodes_and_components_reported(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [
                {"id": f"node-{i}", "name": f"N{i}", "latitude": 0.0, "longitude": 0.0}
                for i in range(4)
            ],
            "edges": [
                {
                    "id": "edge-1",
                    "sourceNodeId": "node-0",
                    "destinationNodeId": "node-1",
                    "distanceKm": 2.0,
                    "travelTimeMin": 3.0,
                }
            ],
        }
        body = post_graph(client, payload).json()
        graph = body["data"]["graph"]
        assert graph["connectedComponents"] == 3
        assert graph["componentSizes"] == [2, 1, 1]
        assert graph["isolatedNodeCount"] == 2


class TestShortestRoute:
    def test_shortest_distance_route_on_demo_network(self, client):
        # DEMO: central -> highway (4.6km) -> coastal (5.4km) = 10.0km.
        body = post_route(client, route_request(weight="distanceKm")).json()
        assert body["status"] == "ok"
        data = body["data"]
        assert data["nodePath"] == ["wh-central", "jn-highway", "sh-coastal"]
        assert [edge["id"] for edge in data["edgePath"]] == ["e22", "e19"]
        assert data["totalDistanceKm"] == 10.0
        assert data["totalTravelTimeMin"] == 17.0
        assert data["edgeCount"] == 2
        assert data["weight"] == "distanceKm"

    def test_fastest_time_route_on_demo_network(self, client):
        # Same OD by time: central -> highway (8min) -> coastal (9min) = 17min.
        body = post_route(client, route_request(weight="travelTimeMin")).json()
        data = body["data"]
        assert data["nodePath"] == ["wh-central", "jn-highway", "sh-coastal"]
        assert data["totalTravelTimeMin"] == 17.0
        assert data["totalDistanceKm"] == 10.0

    def test_shortest_distance_is_not_always_fastest(self, client):
        # A->B: 1km but 60min. A->C->B: 6km but only 10min.
        payload = {
            "disasterId": "d1",
            "nodes": [
                {"id": "A", "name": "A", "latitude": 0.0, "longitude": 0.0},
                {"id": "B", "name": "B", "latitude": 0.1, "longitude": 0.1},
                {"id": "C", "name": "C", "latitude": 0.2, "longitude": 0.2},
            ],
            "edges": [
                {"id": "edge-1", "sourceNodeId": "A", "destinationNodeId": "B", "distanceKm": 1, "travelTimeMin": 60},
                {"id": "edge-2", "sourceNodeId": "A", "destinationNodeId": "C", "distanceKm": 5, "travelTimeMin": 5},
                {"id": "edge-3", "sourceNodeId": "C", "destinationNodeId": "B", "distanceKm": 1, "travelTimeMin": 5},
            ],
            "sourceNodeId": "A",
            "destinationNodeId": "B",
        }
        by_distance = post_route(client, {**payload, "weight": "distanceKm"}).json()["data"]
        assert by_distance["nodePath"] == ["A", "B"]
        assert by_distance["totalDistanceKm"] == 1
        assert by_distance["totalTravelTimeMin"] == 60

        by_time = post_route(client, {**payload, "weight": "travelTimeMin"}).json()["data"]
        assert by_time["nodePath"] == ["A", "C", "B"]
        assert by_time["totalTravelTimeMin"] == 10
        assert by_time["totalDistanceKm"] == 6

    def test_inaccessible_edges_are_never_used(self, client):
        # DEMO direct central->riverside edge (e05) is flooded; the route must
        # detour central -> highway -> rail -> riverside = 24.0km / 39min.
        body = post_route(
            client,
            route_request(
                destinationNodeId="sh-riverside", weight="distanceKm"
            ),
        ).json()
        data = body["data"]
        assert data["nodePath"] == [
            "wh-central",
            "jn-highway",
            "jn-rail",
            "sh-riverside",
        ]
        assert [edge["id"] for edge in data["edgePath"]] == ["e22", "e18", "e15"]
        assert data["totalDistanceKm"] == 24.0
        assert data["totalTravelTimeMin"] == 39.0
        assert "e05" not in [edge["id"] for edge in data["edgePath"]]

    def test_one_way_road_blocks_reverse_route(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [
                {"id": "A", "name": "A", "latitude": 0.0, "longitude": 0.0},
                {"id": "B", "name": "B", "latitude": 0.1, "longitude": 0.1},
            ],
            "edges": [
                {"id": "edge-1", "sourceNodeId": "A", "destinationNodeId": "B", "distanceKm": 2, "travelTimeMin": 3}
            ],
            "sourceNodeId": "B",
            "destinationNodeId": "A",
            "weight": "distanceKm",
        }
        response = post_route(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "ROUTE_NOT_FOUND"

    def test_no_path_between_disconnected_nodes(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [
                {"id": "A", "name": "A", "latitude": 0.0, "longitude": 0.0},
                {"id": "B", "name": "B", "latitude": 0.1, "longitude": 0.1},
                {"id": "C", "name": "C", "latitude": 0.2, "longitude": 0.2},
            ],
            "edges": [
                {"id": "edge-1", "sourceNodeId": "B", "destinationNodeId": "C", "distanceKm": 2, "travelTimeMin": 3}
            ],
            "sourceNodeId": "A",
            "destinationNodeId": "C",
            "weight": "distanceKm",
        }
        response = post_route(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "ROUTE_NOT_FOUND"

    def test_unknown_destination_rejected(self, client):
        response = post_route(
            client,
            route_request(destinationNodeId="ghost-node"),
        )
        assert response.status_code == 422
        body = response.json()
        assert body["error"]["code"] == "ROUTE_NODE_NOT_FOUND"
        assert "ghost-node" in body["error"]["message"]

    def test_unknown_source_rejected(self, client):
        response = post_route(
            client,
            route_request(sourceNodeId="ghost-node", destinationNodeId="sh-coastal"),
        )
        assert response.status_code == 422
        body = response.json()
        assert body["error"]["code"] == "ROUTE_NODE_NOT_FOUND"

    def test_source_equals_destination_returns_degenerate_route(self, client):
        body = post_route(
            client,
            route_request(sourceNodeId="wh-central", destinationNodeId="wh-central"),
        ).json()
        data = body["data"]
        assert data["nodePath"] == ["wh-central"]
        assert data["edgePath"] == []
        assert data["totalDistanceKm"] == 0
        assert data["totalTravelTimeMin"] == 0
        assert data["edgeCount"] == 0
        assert data["message"] == "Source and destination are the same node"

    def test_empty_graph_rejected(self, client):
        payload = route_request()
        payload["nodes"] = []
        payload["edges"] = []
        response = post_route(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "ROAD_GRAPH_EMPTY"

    def test_invalid_weight_rejected(self, client):
        response = post_route(client, route_request(weight="weightKg"))
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"

    def test_missing_weight_rejected(self, client):
        payload = route_request()
        del payload["weight"]
        response = post_route(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
