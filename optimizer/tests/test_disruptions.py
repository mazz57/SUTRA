import copy

from tests.fixtures.demo_allocation import demo_allocation_request


def post(client, payload, algorithm="nearest-first"):
    return client.post(f"/allocation/{algorithm}", json=payload).json()["data"]


def close_edge(payload, edge_id):
    for edge in payload["edges"]:
        if edge["id"] == edge_id:
            edge["isAccessible"] = False


def find_allocation(data, shelter_id, resource):
    return [
        allocation
        for allocation in data["allocations"]
        if allocation["shelterId"] == shelter_id
        and allocation["resourceId"] == resource
    ]


def all_used_edges(data):
    return {edge for allocation in data["allocations"] for edge in allocation["routeEdgeIds"]}


class TestRoadClosure:
    def test_road_closure_reroutes_and_avoids_blocked_edge(self, client):
        # e07 is the direct North Hub -> Coastal High School road.
        baseline = post(client, demo_allocation_request())
        assert "e07" in all_used_edges(baseline)

        payload = demo_allocation_request()
        close_edge(payload, "e07")
        closed = post(client, payload)

        assert "e07" not in all_used_edges(closed)
        coastal_water = find_allocation(closed, "sh-coastal", "water")[0]
        # The detour runs Central -> Highway Turnoff -> Coastal.
        assert coastal_water["warehouseId"] == "wh-central"
        assert coastal_water["routeNodePath"] == [
            "wh-central",
            "jn-highway",
            "sh-coastal",
        ]
        assert coastal_water["routeTravelTimeMin"] == 17
        assert coastal_water["routeEdgeIds"] == ["e22", "e19"]

    def test_road_closure_never_worse_than_unreachable(self, client):
        payload = demo_allocation_request()
        close_edge(payload, "e07")
        data = post(client, payload, algorithm="cpsat")
        assert data["solverStatus"] == "OPTIMAL"
        assert "e07" not in all_used_edges(data)
        # Every shelter is still reachable, so totals match the open network.
        assert data["summary"]["totalAllocatedQuantity"] == 4680
        assert data["summary"]["totalUnmetQuantity"] == 430

    def test_closing_only_route_makes_shelter_unreachable(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [
                {"id": "W", "name": "W", "latitude": 0.0, "longitude": 0.0},
                {"id": "S", "name": "S", "latitude": 0.0, "longitude": 0.0},
            ],
            "edges": [
                {
                    "id": "only",
                    "sourceNodeId": "W",
                    "destinationNodeId": "S",
                    "distanceKm": 5,
                    "travelTimeMin": 10,
                    "isAccessible": True,
                }
            ],
            "warehouses": [
                {
                    "id": "w1",
                    "name": "W",
                    "nodeId": "W",
                    "inventory": [{"resourceId": "food", "availableQuantity": 100}],
                }
            ],
            "shelters": [
                {
                    "id": "s1",
                    "name": "S",
                    "nodeId": "S",
                    "demands": [
                        {
                            "resourceId": "food",
                            "requiredQuantity": 50,
                            "priority": "HIGH",
                            "isVerified": True,
                        }
                    ],
                }
            ],
        }
        assert post(client, payload)["unmet"] == []
        close_edge(payload, "only")
        unmet = post(client, payload)["unmet"]
        assert unmet[0]["reason"] == "NO_REACHABLE_WAREHOUSE"
        assert unmet[0]["unmetQuantity"] == 50


class TestReoptimisation:
    def test_previous_result_preserved(self, client):
        payload = demo_allocation_request()
        baseline = post(client, payload, algorithm="cpsat")
        snapshot = copy.deepcopy(baseline)

        close_edge(payload, "e07")
        rerun = post(client, payload, algorithm="cpsat")

        # The earlier run object is untouched by the new run.
        assert baseline == snapshot
        # Reoptimisation actually produced a different route plan.
        assert baseline["allocations"] != rerun["allocations"]
        assert "e07" not in all_used_edges(rerun)

    def test_demand_change_reoptimises_totals(self, client):
        payload = demo_allocation_request()
        baseline = post(client, payload, algorithm="nearest-first")
        snapshot = copy.deepcopy(baseline)

        # Hall water demand grows from 400 to 2400 (adds 2000).
        for shelter in payload["shelters"]:
            if shelter["id"] == "sh-hall":
                for demand in shelter["demands"]:
                    if demand["resourceId"] == "water":
                        demand["requiredQuantity"] = 2400

        rerun = post(client, payload, algorithm="nearest-first")

        assert baseline == snapshot
        assert baseline["summary"]["totalRequiredQuantity"] == 5110
        assert rerun["summary"]["totalRequiredQuantity"] == 7110
        assert rerun["summary"]["totalAllocatedQuantity"] == 5980
        assert rerun["summary"]["totalUnmetQuantity"] == 1130
        water = next(
            entry
            for entry in rerun["summary"]["perResource"]
            if entry["resourceId"] == "water"
        )
        assert water["allocatedQuantity"] == 3000
        assert water["unmetQuantity"] == 700
