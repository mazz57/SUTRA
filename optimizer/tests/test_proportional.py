from tests.fixtures.demo_allocation import demo_allocation_request


def post_allocation(client, payload):
    return client.post("/allocation/proportional", json=payload)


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


def allocated_by_shelter(data, resource):
    totals = {}
    for allocation in data["allocations"]:
        if allocation["resourceId"] == resource:
            totals[allocation["shelterId"]] = (
                totals.get(allocation["shelterId"], 0)
                + allocation["allocatedQuantity"]
            )
    return totals


def unmet_by_shelter(data, resource):
    return {
        line["shelterId"]: line["unmetQuantity"]
        for line in data["unmet"]
        if line["resourceId"] == resource
    }


class TestProportionalAllocation:
    def test_splits_stock_equally_when_short(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S1"), node("S2")],
            "edges": [
                edge("r1", "W", "S1", 2, 5),
                edge("r2", "W", "S2", 3, 6),
            ],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [
                shelter("s1", "S1", [("food", 100, "HIGH", True)]),
                shelter("s2", "S2", [("food", 100, "HIGH", True)]),
            ],
        }
        data = post_allocation(client, payload).json()["data"]
        assert allocated_by_shelter(data, "food") == {"s1": 50, "s2": 50}
        assert unmet_by_shelter(data, "food") == {"s1": 50, "s2": 50}
        assert all(line["reason"] == "INSUFFICIENT_TOTAL_STOCK" for line in data["unmet"])

    def test_remainder_goes_to_shelter_id_tiebreak(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S1"), node("S2")],
            "edges": [
                edge("r1", "W", "S1", 2, 5),
                edge("r2", "W", "S2", 3, 6),
            ],
            "warehouses": [warehouse("w1", "W", [("food", 101)])],
            "shelters": [
                shelter("s1", "S1", [("food", 100, "HIGH", True)]),
                shelter("s2", "S2", [("food", 100, "HIGH", True)]),
            ],
        }
        data = post_allocation(client, payload).json()["data"]
        assert allocated_by_shelter(data, "food") == {"s1": 51, "s2": 50}
        assert unmet_by_shelter(data, "food") == {"s1": 49, "s2": 50}

    def test_full_demand_when_stock_sufficient(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S1"), node("S2")],
            "edges": [
                edge("r1", "W", "S1", 2, 5),
                edge("r2", "W", "S2", 3, 6),
            ],
            "warehouses": [warehouse("w1", "W", [("food", 300)])],
            "shelters": [
                shelter("s1", "S1", [("food", 100, "HIGH", True)]),
                shelter("s2", "S2", [("food", 100, "LOW", True)]),
            ],
        }
        data = post_allocation(client, payload).json()["data"]
        assert allocated_by_shelter(data, "food") == {"s1": 100, "s2": 100}
        assert data["unmet"] == []

    def test_nearest_warehouse_delivers_share(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W1"), node("W2"), node("S")],
            "edges": [
                edge("r1", "W1", "S", 2, 5),
                edge("r2", "W2", "S", 8, 20),
            ],
            "warehouses": [
                warehouse("w-near", "W1", [("food", 30)]),
                warehouse("w-far", "W2", [("food", 30)]),
            ],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", True)])],
        }
        data = post_allocation(client, payload).json()["data"]
        assert [a["warehouseId"] for a in data["allocations"]] == ["w-near", "w-far"]
        assert [a["allocatedQuantity"] for a in data["allocations"]] == [30, 30]
        assert data["unmet"][0]["unmetQuantity"] == 40
        assert data["unmet"][0]["reason"] == "INSUFFICIENT_TOTAL_STOCK"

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
        assert allocated_by_shelter(data, "food") == {"s2": 100}
        assert data["skipped"] == [
            {
                "shelterId": "s1",
                "resourceId": "food",
                "requiredQuantity": 100,
                "reason": "DEMAND_UNVERIFIED",
            }
        ]
        assert data["summary"]["totalSkippedQuantity"] == 100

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

    def test_no_route_reason(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "S", "W", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [shelter("s1", "S", [("food", 50, "HIGH", True)])],
        }
        unmet = post_allocation(client, payload).json()["data"]["unmet"]
        assert unmet[0]["reason"] == "NO_REACHABLE_WAREHOUSE"

    def test_resource_types_handled_independently(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 50), ("medicine", 30)])],
            "shelters": [
                shelter(
                    "s1",
                    "S",
                    [("food", 40, "HIGH", True), ("medicine", 30, "HIGH", True)],
                )
            ],
        }
        data = post_allocation(client, payload).json()["data"]
        assert allocated_by_shelter(data, "food") == {"s1": 40}
        assert allocated_by_shelter(data, "medicine") == {"s1": 30}
        assert data["summary"]["perResource"] == [
            {"resourceId": "food", "requiredQuantity": 40, "allocatedQuantity": 40,
             "unmetQuantity": 0, "skippedQuantity": 0},
            {"resourceId": "medicine", "requiredQuantity": 30, "allocatedQuantity": 30,
             "unmetQuantity": 0, "skippedQuantity": 0},
        ]

    def test_demo_scenario_shortages_shared_proportionally(self, client):
        data = post_allocation(client, demo_allocation_request()).json()["data"]
        summary = data["summary"]
        assert summary["totalRequiredQuantity"] == 5110
        assert summary["totalAllocatedQuantity"] == 4680
        assert summary["totalUnmetQuantity"] == 430
        # Blanket stock (850) is shared across 1100 required units.
        assert allocated_by_shelter(data, "blanket") == {
            "sh-campus": 232,
            "sh-coastal": 270,
            "sh-hall": 193,
            "sh-riverside": 155,
        }
        assert unmet_by_shelter(data, "blanket") == {
            "sh-campus": 68,
            "sh-coastal": 80,
            "sh-hall": 57,
            "sh-riverside": 45,
        }
        # Tarpaulin stock (630) is shared across 810 required units.
        assert allocated_by_shelter(data, "tarp") == {
            "sh-campus": 171,
            "sh-coastal": 195,
            "sh-hall": 140,
            "sh-riverside": 124,
        }
        assert unmet_by_shelter(data, "tarp") == {
            "sh-campus": 49,
            "sh-coastal": 55,
            "sh-hall": 40,
            "sh-riverside": 36,
        }

    def test_quantities_never_negative_and_stock_respected(self, client):
        data = post_allocation(client, demo_allocation_request()).json()["data"]
        for allocation in data["allocations"]:
            assert allocation["allocatedQuantity"] > 0
        for line in data["unmet"]:
            assert line["unmetQuantity"] > 0
            assert (
                line["fulfilledQuantity"] + line["unmetQuantity"]
                == line["requiredQuantity"]
            )
        request = demo_allocation_request()
        initial = {
            (w["id"], item["resourceId"]): item["availableQuantity"]
            for w in request["warehouses"]
            for item in w["inventory"]
        }
        used = {}
        for allocation in data["allocations"]:
            key = (allocation["warehouseId"], allocation["resourceId"])
            used[key] = used.get(key, 0) + allocation["allocatedQuantity"]
        for entry in data["remainingInventory"]:
            key = (entry["warehouseId"], entry["resourceId"])
            assert entry["availableQuantity"] == initial[key] - used.get(key, 0)
            assert entry["availableQuantity"] >= 0
        for entry in data["summary"]["perResource"]:
            assert (
                entry["requiredQuantity"]
                == entry["allocatedQuantity"]
                + entry["unmetQuantity"]
                + entry["skippedQuantity"]
            )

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
