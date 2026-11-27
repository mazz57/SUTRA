from tests.fixtures.demo_allocation import demo_allocation_request


def node(node_id):
    return {"id": node_id, "name": node_id.upper(), "latitude": 0.0, "longitude": 0.0}


def edge(edge_id, source, destination, distance_km, time_min, accessible=True):
    return {
        "id": edge_id,
        "sourceNodeId": source,
        "destinationNodeId": destination,
        "distanceKm": distance_km,
        "travelTimeMin": time_min,
        "isAccessible": accessible,
    }


def warehouse(warehouse_id, node_id, inventory):
    return {
        "id": warehouse_id,
        "name": warehouse_id.upper(),
        "nodeId": node_id,
        "inventory": [
            {"resourceId": resource, "availableQuantity": quantity}
            for resource, quantity in inventory
        ],
    }


def shelter(shelter_id, node_id, demands):
    return {
        "id": shelter_id,
        "name": shelter_id.upper(),
        "nodeId": node_id,
        "demands": [
            {
                "resourceId": resource,
                "requiredQuantity": quantity,
                "priority": priority,
                "isVerified": verified,
            }
            for resource, quantity, priority, verified in demands
        ],
    }


def compare(client, payload):
    return client.post("/allocation/compare", json=payload)


class TestAlgorithmComparison:
    def test_returns_all_algorithms_in_order(self, client):
        body = compare(client, demo_allocation_request()).json()
        assert body["status"] == "ok"
        data = body["data"]
        assert [entry["algorithm"] for entry in data["algorithms"]] == [
            "NEAREST_FIRST",
            "PROPORTIONAL",
            "CP_SAT",
        ]
        assert data["comparisonOrder"] == [
            "NEAREST_FIRST",
            "PROPORTIONAL",
            "CP_SAT",
        ]

    def test_demo_scenario_all_algorithms_fulfil_same_total(self, client):
        data = compare(client, demo_allocation_request()).json()["data"]
        entries = {entry["algorithm"]: entry for entry in data["algorithms"]}
        for algorithm in ("NEAREST_FIRST", "PROPORTIONAL", "CP_SAT"):
            assert entries[algorithm]["totalAllocatedQuantity"] == 4680
            assert entries[algorithm]["totalUnmetQuantity"] == 430
            assert entries[algorithm]["fulfilmentPercent"] == 91.59
        assert sorted(data["bestByAllocatedQuantity"]) == [
            "CP_SAT",
            "NEAREST_FIRST",
            "PROPORTIONAL",
        ]
        assert entries["CP_SAT"]["solverStatus"] == "OPTIMAL"
        assert entries["CP_SAT"]["executionTimeMs"] >= 0

    def test_cpsat_beats_greedy_when_reachability_conflicts(self, client):
        # W2 is the only warehouse that can reach S2, but it is also the
        # nearest warehouse to S1. Greedy algorithms spend W2 on S1 and leave
        # S2 unreachable; CP-SAT finds the globally feasible plan.
        payload = {
            "disasterId": "d1",
            "nodes": [node("W1"), node("W2"), node("S1"), node("S2")],
            "edges": [
                edge("e1", "W1", "S1", 9, 10),
                edge("e2", "W2", "S1", 4, 5),
                edge("e3", "W2", "S2", 5, 6),
            ],
            "warehouses": [
                warehouse("w1", "W1", [("food", 10)]),
                warehouse("w2", "W2", [("food", 10)]),
            ],
            "shelters": [
                shelter("s1", "S1", [("food", 10, "HIGH", True)]),
                shelter("s2", "S2", [("food", 10, "HIGH", True)]),
            ],
        }
        entries = {
            entry["algorithm"]: entry
            for entry in compare(client, payload).json()["data"]["algorithms"]
        }
        assert entries["NEAREST_FIRST"]["totalAllocatedQuantity"] == 10
        assert entries["PROPORTIONAL"]["totalAllocatedQuantity"] == 10
        assert entries["CP_SAT"]["totalAllocatedQuantity"] == 20
        assert entries["CP_SAT"]["totalUnmetQuantity"] == 0
        assert compare(client, payload).json()["data"]["bestByAllocatedQuantity"] == [
            "CP_SAT"
        ]

    def test_empty_road_network_rejected(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [],
            "edges": [],
            "warehouses": [warehouse("w1", "W", [("food", 10)])],
            "shelters": [shelter("s1", "S", [("food", 25, "HIGH", True)])],
        }
        response = compare(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "ROAD_GRAPH_EMPTY"
