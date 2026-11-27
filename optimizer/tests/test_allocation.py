from tests.fixtures.demo_road_network import DISASTER_ID, demo_request
from tests.fixtures.demo_allocation import demo_allocation_request


def post_allocation(client, payload):
    return client.post("/allocation/nearest-first", json=payload)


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


class TestNearestFirstAllocation:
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
        allocations = body["data"]["allocations"]
        assert len(allocations) == 1
        assert allocations[0]["allocatedQuantity"] == 100
        assert allocations[0]["warehouseId"] == "w1"
        assert body["data"]["unmet"] == []
        assert body["data"]["summary"]["totalUnmetQuantity"] == 0

    def test_nearest_warehouse_selected(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W1"), node("W2"), node("S")],
            "edges": [
                edge("r1", "W1", "S", 2, 5),
                edge("r2", "W2", "S", 8, 20),
            ],
            "warehouses": [
                warehouse("w-near", "W1", [("food", 100)]),
                warehouse("w-far", "W2", [("food", 100)]),
            ],
            "shelters": [shelter("s1", "S", [("food", 50, "HIGH", True)])],
        }
        allocations = post_allocation(client, payload).json()["data"]["allocations"]
        assert len(allocations) == 1
        assert allocations[0]["warehouseId"] == "w-near"
        assert allocations[0]["routeTravelTimeMin"] == 5
        assert allocations[0]["routeNodePath"] == ["W1", "S"]

    def test_nearest_warehouse_partial_then_next(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W1"), node("W2"), node("S")],
            "edges": [
                edge("r1", "W1", "S", 2, 5),
                edge("r2", "W2", "S", 8, 20),
            ],
            "warehouses": [
                warehouse("w-near", "W1", [("food", 40)]),
                warehouse("w-far", "W2", [("food", 100)]),
            ],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", True)])],
        }
        body = post_allocation(client, payload).json()["data"]
        assert len(body["allocations"]) == 2
        assert body["allocations"][0]["warehouseId"] == "w-near"
        assert body["allocations"][0]["allocatedQuantity"] == 40
        assert body["allocations"][1]["warehouseId"] == "w-far"
        assert body["allocations"][1]["allocatedQuantity"] == 60
        assert body["unmet"] == []

    def test_total_stock_insufficient(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 50)])],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", True)])],
        }
        body = post_allocation(client, payload).json()["data"]
        assert body["summary"]["totalAllocatedQuantity"] == 50
        assert len(body["unmet"]) == 1
        assert body["unmet"][0]["unmetQuantity"] == 50
        assert body["unmet"][0]["reason"] == "INSUFFICIENT_TOTAL_STOCK"

    def test_no_warehouse_has_resource(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("medicine", 100)])],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", True)])],
        }
        unmet = post_allocation(client, payload).json()["data"]["unmet"]
        assert len(unmet) == 1
        assert unmet[0]["reason"] == "NO_STOCK_AVAILABLE"
        assert unmet[0]["unmetQuantity"] == 100

    def test_no_directed_route_to_warehouse(self, client):
        # Road only exists shelter -> warehouse; direction is preserved so the
        # warehouse can never reach the shelter.
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "S", "W", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [shelter("s1", "S", [("food", 50, "HIGH", True)])],
        }
        unmet = post_allocation(client, payload).json()["data"]["unmet"]
        assert len(unmet) == 1
        assert unmet[0]["reason"] == "NO_REACHABLE_WAREHOUSE"
        assert unmet[0]["unmetQuantity"] == 50

    def test_inaccessible_road_never_used(self, client):
        # Direct W->S road is flooded; allocation must take the detour.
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

    def test_inaccessible_road_only_connection_is_unreachable(self, client):
        # Flooded direct road and no alternative: warehouse is unreachable.
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("blocked", "W", "S", 1, 5, accessible=False)],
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
            "warehouses": [
                warehouse("w1", "W", [("food", 50), ("medicine", 30)])
            ],
            "shelters": [
                shelter(
                    "s1",
                    "S",
                    [("food", 40, "HIGH", True), ("medicine", 30, "HIGH", True)],
                )
            ],
        }
        body = post_allocation(client, payload).json()["data"]
        assert len(body["allocations"]) == 2
        by_resource = {a["resourceId"]: a["allocatedQuantity"] for a in body["allocations"]}
        assert by_resource == {"food": 40, "medicine": 30}
        assert body["summary"]["perResource"] == [
            {"resourceId": "food", "requiredQuantity": 40, "allocatedQuantity": 40,
             "unmetQuantity": 0, "skippedQuantity": 0},
            {"resourceId": "medicine", "requiredQuantity": 30, "allocatedQuantity": 30,
             "unmetQuantity": 0, "skippedQuantity": 0},
        ]

    def test_competing_shelters_first_processed_wins(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S1"), node("S2")],
            "edges": [
                edge("r1", "W", "S1", 2, 5),
                edge("r2", "W", "S2", 3, 6),
            ],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [
                shelter("s-critical", "S1", [("food", 80, "CRITICAL", True)]),
                shelter("s-low", "S2", [("food", 80, "LOW", True)]),
            ],
        }
        body = post_allocation(client, payload).json()["data"]
        # CRITICAL shelter is processed first and takes its full 80.
        assert body["allocations"][0]["shelterId"] == "s-critical"
        assert body["allocations"][0]["allocatedQuantity"] == 80
        assert body["allocations"][1]["shelterId"] == "s-low"
        assert body["allocations"][1]["allocatedQuantity"] == 20
        assert body["unmet"][0]["shelterId"] == "s-low"
        assert body["unmet"][0]["unmetQuantity"] == 60
        assert body["unmet"][0]["reason"] == "INSUFFICIENT_TOTAL_STOCK"

    def test_priority_processing_order(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S1"), node("S2")],
            "edges": [
                edge("r1", "W", "S1", 2, 5),
                edge("r2", "W", "S2", 3, 6),
            ],
            "warehouses": [warehouse("w1", "W", [("food", 50)])],
            "shelters": [
                shelter("s-low", "S2", [("food", 100, "LOW", True)]),
                shelter("s-critical", "S1", [("food", 10, "CRITICAL", True)]),
            ],
        }
        body = post_allocation(client, payload).json()["data"]
        assert body["allocations"][0]["shelterId"] == "s-critical"
        assert body["allocations"][0]["allocatedQuantity"] == 10
        assert body["unmet"][0]["shelterId"] == "s-low"
        assert body["unmet"][0]["unmetQuantity"] == 60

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
                shelter("s1", "S1", [("food", 30, "CRITICAL", False)]),
                shelter("s2", "S2", [("food", 30, "HIGH", True)]),
            ],
        }
        body = post_allocation(client, payload).json()["data"]
        assert body["allocations"] == [
            {
                "shelterId": "s2",
                "warehouseId": "w1",
                "resourceId": "food",
                "allocatedQuantity": 30,
                "routeDistanceKm": 3,
                "routeTravelTimeMin": 6,
                "routeNodePath": ["W", "S2"],
                "routeEdgeIds": ["r2"],
            }
        ]
        assert len(body["skipped"]) == 1
        assert body["skipped"][0] == {
            "shelterId": "s1",
            "resourceId": "food",
            "requiredQuantity": 30,
            "reason": "DEMAND_UNVERIFIED",
        }
        assert body["summary"]["totalSkippedQuantity"] == 30


class TestAllocationIntegrity:
    def test_demo_scenario_allocations(self, client):
        body = post_allocation(client, demo_allocation_request()).json()
        assert body["status"] == "ok"
        data = body["data"]
        per_resource = {entry["resourceId"]: entry for entry in data["summary"]["perResource"]}
        assert per_resource["water"]["requiredQuantity"] == 1700
        assert per_resource["water"]["allocatedQuantity"] == 1700
        assert per_resource["water"]["unmetQuantity"] == 0
        assert per_resource["rice"]["allocatedQuantity"] == 1300
        assert per_resource["medicine"]["allocatedQuantity"] == 200
        # Blankets: 850 stock vs 1100 demand -> 250 unmet.
        assert per_resource["blanket"]["allocatedQuantity"] == 850
        assert per_resource["blanket"]["unmetQuantity"] == 250
        # Tarpaulin: 630 stock vs 810 demand -> 180 unmet.
        assert per_resource["tarp"]["allocatedQuantity"] == 630
        assert per_resource["tarp"]["unmetQuantity"] == 180
        assert data["summary"]["totalRequiredQuantity"] == 5110
        assert data["summary"]["totalAllocatedQuantity"] == 4680
        assert data["summary"]["totalUnmetQuantity"] == 430

    def test_demo_scenario_nearest_warehouse_choices(self, client):
        data = post_allocation(client, demo_allocation_request()).json()["data"]
        # Coastal school is served by the North Hub (13 min direct road).
        coastal_water = next(
            a for a in data["allocations"]
            if a["shelterId"] == "sh-coastal" and a["resourceId"] == "water"
        )
        assert coastal_water["warehouseId"] == "wh-north"
        assert coastal_water["routeNodePath"] == ["wh-north", "sh-coastal"]
        # Riverside is served by the South Depot (11 min direct road).
        riverside_water = next(
            a for a in data["allocations"]
            if a["shelterId"] == "sh-riverside" and a["resourceId"] == "water"
        )
        assert riverside_water["warehouseId"] == "wh-south"
        # The flooded central->riverside road is never used anywhere.
        flooded_paths = [
            a for a in data["allocations"]
            if a["warehouseId"] == "wh-central" and a["shelterId"] == "sh-riverside"
        ]
        assert flooded_paths == []
        # Blanket shortage: hall gets 200 from south then runs dry, riverside
        # gets nothing left.
        hall_blanket = [a for a in data["allocations"]
                        if a["shelterId"] == "sh-hall" and a["resourceId"] == "blanket"]
        assert [a["allocatedQuantity"] for a in hall_blanket] == [200]
        hall_blanket_unmet = next(u for u in data["unmet"]
                                  if u["shelterId"] == "sh-hall" and u["resourceId"] == "blanket")
        assert hall_blanket_unmet["unmetQuantity"] == 50
        assert hall_blanket_unmet["reason"] == "INSUFFICIENT_TOTAL_STOCK"
        riverside_blanket_unmet = next(u for u in data["unmet"]
                                       if u["shelterId"] == "sh-riverside" and u["resourceId"] == "blanket")
        assert riverside_blanket_unmet["reason"] == "NO_STOCK_AVAILABLE"

    def test_quantities_never_negative_and_math_consistent(self, client):
        body = post_allocation(client, demo_allocation_request()).json()["data"]
        for allocation in body["allocations"]:
            assert allocation["allocatedQuantity"] > 0
        for line in body["unmet"]:
            assert line["unmetQuantity"] > 0
            assert (
                line["fulfilledQuantity"] + line["unmetQuantity"]
                == line["requiredQuantity"]
            )
        for entry in body["remainingInventory"]:
            assert entry["availableQuantity"] >= 0
        # Per resource: required == allocated + unmet (unverified excluded).
        for entry in body["summary"]["perResource"]:
            assert (
                entry["requiredQuantity"]
                == entry["allocatedQuantity"] + entry["unmetQuantity"] + entry["skippedQuantity"]
            )
        # Remaining inventory equals initial stock minus allocations per
        # warehouse and resource.
        request = demo_allocation_request()
        initial = {
            (w["id"], item["resourceId"]): item["availableQuantity"]
            for w in request["warehouses"]
            for item in w["inventory"]
        }
        used = {}
        for allocation in body["allocations"]:
            key = (allocation["warehouseId"], allocation["resourceId"])
            used[key] = used.get(key, 0) + allocation["allocatedQuantity"]
        for entry in body["remainingInventory"]:
            key = (entry["warehouseId"], entry["resourceId"])
            assert entry["availableQuantity"] == initial[key] - used.get(key, 0)

    def test_empty_shelters_returns_empty_result(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W")],
            "edges": [],
            "warehouses": [warehouse("w1", "W", [("food", 10)])],
            "shelters": [],
        }
        body = post_allocation(client, payload).json()["data"]
        assert body["allocations"] == []
        assert body["unmet"] == []
        assert body["skipped"] == []
        assert body["summary"]["demandLineCount"] == 0

    def test_no_warehouses_unmet_no_stock(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("S")],
            "edges": [],
            "warehouses": [],
            "shelters": [shelter("s1", "S", [("food", 25, "HIGH", True)])],
        }
        unmet = post_allocation(client, payload).json()["data"]["unmet"]
        assert unmet[0]["reason"] == "NO_STOCK_AVAILABLE"
        assert unmet[0]["unmetQuantity"] == 25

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

    def test_unknown_warehouse_node_reference_rejected(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "ghost-node", [("food", 10)])],
            "shelters": [shelter("s1", "S", [("food", 25, "HIGH", True)])],
        }
        response = post_allocation(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "NODE_REFERENCE_NOT_FOUND"

    def test_unknown_shelter_node_reference_rejected(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 10)])],
            "shelters": [shelter("s1", "ghost-node", [("food", 25, "HIGH", True)])],
        }
        response = post_allocation(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "NODE_REFERENCE_NOT_FOUND"

    def test_duplicate_warehouse_ids_rejected(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [
                warehouse("w1", "W", [("food", 10)]),
                warehouse("w1", "W", [("food", 5)]),
            ],
            "shelters": [shelter("s1", "S", [("food", 25, "HIGH", True)])],
        }
        response = post_allocation(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "WAREHOUSE_DUPLICATE"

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

    def test_zero_or_negative_demand_rejected(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 10)])],
            "shelters": [shelter("s1", "S", [("food", 0, "HIGH", True)])],
        }
        response = post_allocation(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"

    def test_invalid_priority_rejected(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 10)])],
            "shelters": [shelter("s1", "S", [("food", 25, "URGENT", True)])],
        }
        response = post_allocation(client, payload)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
