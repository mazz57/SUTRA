from tests.fixtures.demo_allocation import demo_allocation_request


def post_allocation(client, payload):
    return client.post("/allocation/cpsat", json=payload)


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


def allocated_for(data, shelter_id, resource):
    return sum(
        allocation["allocatedQuantity"]
        for allocation in data["allocations"]
        if allocation["shelterId"] == shelter_id
        and allocation["resourceId"] == resource
    )


class TestCpsatAllocation:
    def test_single_warehouse_fully_satisfies_demand(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 150)])],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", True)])],
        }
        body = post_allocation(client, payload).json()
        assert body["status"] == "ok"
        data = body["data"]
        assert data["solverStatus"] == "OPTIMAL"
        assert data["allocations"][0]["allocatedQuantity"] == 100
        assert data["unmet"] == []
        assert data["objectiveValue"] == 100.0
        assert data["executionTimeMs"] >= 0

    def test_priority_dominates_distance(self, client):
        # CRITICAL shelter is farther away but must be served first.
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S1"), node("S2")],
            "edges": [
                edge("r1", "W", "S1", 9, 40),
                edge("r2", "W", "S2", 1, 3),
            ],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [
                shelter("s-critical", "S1", [("food", 80, "CRITICAL", True)]),
                shelter("s-low", "S2", [("food", 80, "LOW", True)]),
            ],
        }
        data = post_allocation(client, payload).json()["data"]
        assert allocated_for(data, "s-critical", "food") == 80
        assert allocated_for(data, "s-low", "food") == 20
        unmet = {line["shelterId"]: line for line in data["unmet"]}
        assert unmet["s-low"]["unmetQuantity"] == 60
        assert unmet["s-low"]["reason"] == "INSUFFICIENT_TOTAL_STOCK"

    def test_inaccessible_road_never_used(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("M"), node("S")],
            "edges": [
                edge("blocked", "W", "S", 1, 5, accessible=False),
                edge("r1", "W", "M", 4, 8),
                edge("r2", "M", "S", 3, 7),
            ],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [shelter("s1", "S", [("food", 40, "HIGH", True)])],
        }
        allocations = post_allocation(client, payload).json()["data"]["allocations"]
        assert len(allocations) == 1
        assert allocations[0]["routeNodePath"] == ["W", "M", "S"]
        assert "blocked" not in allocations[0]["routeEdgeIds"]

    def test_directed_route_preserved(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "S", "W", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [shelter("s1", "S", [("food", 50, "HIGH", True)])],
        }
        unmet = post_allocation(client, payload).json()["data"]["unmet"]
        assert unmet[0]["reason"] == "NO_REACHABLE_WAREHOUSE"

    def test_no_stock_reason(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("medicine", 100)])],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", True)])],
        }
        unmet = post_allocation(client, payload).json()["data"]["unmet"]
        assert unmet[0]["reason"] == "NO_STOCK_AVAILABLE"

    def test_unverified_demand_skipped(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S1"), node("S2")],
            "edges": [
                edge("r1", "W", "S1", 2, 5),
                edge("r2", "W", "S2", 3, 6),
            ],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [
                shelter("s1", "S1", [("food", 100, "CRITICAL", False)]),
                shelter("s2", "S2", [("food", 100, "HIGH", True)]),
            ],
        }
        data = post_allocation(client, payload).json()["data"]
        assert allocated_for(data, "s2", "food") == 100
        assert data["skipped"] == [
            {
                "shelterId": "s1",
                "resourceId": "food",
                "requiredQuantity": 100,
                "reason": "DEMAND_UNVERIFIED",
            }
        ]

    def test_demo_scenario_totals_and_priority(self, client):
        data = post_allocation(client, demo_allocation_request()).json()["data"]
        summary = data["summary"]
        assert summary["totalRequiredQuantity"] == 5110
        assert summary["totalAllocatedQuantity"] == 4680
        assert summary["totalUnmetQuantity"] == 430
        per_resource = {
            entry["resourceId"]: entry for entry in summary["perResource"]
        }
        for resource in ("water", "rice", "medicine"):
            assert per_resource[resource]["unmetQuantity"] == 0
        assert per_resource["blanket"]["allocatedQuantity"] == 850
        assert per_resource["blanket"]["unmetQuantity"] == 250
        assert per_resource["tarp"]["allocatedQuantity"] == 630
        assert per_resource["tarp"]["unmetQuantity"] == 180
        # CRITICAL coastal demand is fully served; MEDIUM riverside is starved.
        assert allocated_for(data, "sh-coastal", "blanket") == 350
        assert allocated_for(data, "sh-coastal", "tarp") == 250
        assert allocated_for(data, "sh-riverside", "blanket") == 0
        assert allocated_for(data, "sh-riverside", "tarp") == 0
        high_unmet = sum(
            line["unmetQuantity"]
            for line in data["unmet"]
            if line["shelterId"] in ("sh-hall", "sh-campus")
        )
        assert high_unmet == 70  # 50 blankets + 20 tarpaulins

    def test_demo_scenario_respects_hard_constraints(self, client):
        request = demo_allocation_request()
        data = post_allocation(client, request).json()["data"]
        initial = {
            (w["id"], item["resourceId"]): item["availableQuantity"]
            for w in request["warehouses"]
            for item in w["inventory"]
        }
        used_stock = {}
        used_demand = {}
        for allocation in data["allocations"]:
            assert allocation["allocatedQuantity"] > 0
            stock_key = (allocation["warehouseId"], allocation["resourceId"])
            demand_key = (allocation["shelterId"], allocation["resourceId"])
            used_stock[stock_key] = (
                used_stock.get(stock_key, 0) + allocation["allocatedQuantity"]
            )
            used_demand[demand_key] = (
                used_demand.get(demand_key, 0) + allocation["allocatedQuantity"]
            )
        for key, used in used_stock.items():
            assert used <= initial[key]
        for (shelter_id, resource), used in used_demand.items():
            required = next(
                demand["requiredQuantity"]
                for shelter in request["shelters"]
                if shelter["id"] == shelter_id
                for demand in shelter["demands"]
                if demand["resourceId"] == resource
            )
            assert used <= required

    def test_deterministic_across_runs(self, client):
        first = post_allocation(client, demo_allocation_request()).json()["data"]
        second = post_allocation(client, demo_allocation_request()).json()["data"]
        assert first["allocations"] == second["allocations"]
        assert first["unmet"] == second["unmet"]

    def test_empty_road_network_rejected(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [],
            "edges": [],
            "warehouses": [warehouse("w1", "W", [("food", 10)])],
            "shelters": [shelter("s1", "S", [("food", 25, "HIGH", True)])],
        }
        response = post_allocation(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "ROAD_GRAPH_EMPTY"

    def test_negative_inventory_rejected(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", -5)])],
            "shelters": [shelter("s1", "S", [("food", 25, "HIGH", True)])],
        }
        response = post_allocation(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
