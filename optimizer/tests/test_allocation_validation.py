import pytest

from app.core.errors import AppError
from app.services import allocation_common as common

ALGORITHM_PATHS = [
    "/allocation/nearest-first",
    "/allocation/proportional",
    "/allocation/cpsat",
]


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


class TestInvariantValidation:
    def payload(self):
        return {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", True)])],
        }

    def allocation(self, quantity):
        return {
            "shelterId": "s1",
            "warehouseId": "w1",
            "resourceId": "food",
            "allocatedQuantity": quantity,
            "routeDistanceKm": 5,
            "routeTravelTimeMin": 10,
            "routeNodePath": ["W", "S"],
            "routeEdgeIds": ["r1"],
        }

    def test_valid_allocation_passes(self):
        payload = self.payload()
        common.validate_allocation_output(
            _PydanticPayload(payload), common.initial_inventory(_PydanticPayload(payload)),
            [self.allocation(100)],
        )

    def test_over_shipping_warehouse_rejected(self):
        payload = _PydanticPayload(self.payload())
        with pytest.raises(AppError) as error:
            common.validate_allocation_output(
                payload, common.initial_inventory(payload), [self.allocation(101)]
            )
        assert error.value.code == "ALLOCATION_INVARIANT_VIOLATED"
        assert "only holds 100" in error.value.message

    def test_over_delivering_shelter_rejected(self):
        payload = self.payload()
        payload["warehouses"] = [warehouse("w1", "W", [("food", 500)])]
        parsed = _PydanticPayload(payload)
        with pytest.raises(AppError) as error:
            common.validate_allocation_output(
                parsed, common.initial_inventory(parsed), [self.allocation(150)]
            )
        assert error.value.code == "ALLOCATION_INVARIANT_VIOLATED"
        assert "requires 100" in error.value.message

    def test_non_positive_allocation_rejected(self):
        payload = _PydanticPayload(self.payload())
        with pytest.raises(AppError) as error:
            common.validate_allocation_output(
                payload, common.initial_inventory(payload), [self.allocation(0)]
            )
        assert error.value.code == "ALLOCATION_INVARIANT_VIOLATED"
        assert "non-positive" in error.value.message


def _PydanticPayload(payload):
    from app.schemas.allocation import AllocationRequest

    return AllocationRequest(**payload)


class TestReasonCodes:
    def test_reason_catalogue_exposed(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 10)])],
            "shelters": [shelter("s1", "S", [("food", 10, "HIGH", True)])],
        }
        for path in ALGORITHM_PATHS:
            data = client.post(path, json=payload).json()["data"]
            assert set(data["reasonCodes"]) == {
                "NO_STOCK_AVAILABLE",
                "NO_REACHABLE_WAREHOUSE",
                "INSUFFICIENT_TOTAL_STOCK",
                "DEMAND_UNVERIFIED",
            }

    def test_no_stock_reason_consistent(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("medicine", 100)])],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", True)])],
        }
        for path in ALGORITHM_PATHS:
            unmet = client.post(path, json=payload).json()["data"]["unmet"]
            assert unmet[0]["reason"] == "NO_STOCK_AVAILABLE"

    def test_no_route_reason_consistent(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "S", "W", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [shelter("s1", "S", [("food", 50, "HIGH", True)])],
        }
        for path in ALGORITHM_PATHS:
            unmet = client.post(path, json=payload).json()["data"]["unmet"]
            assert unmet[0]["reason"] == "NO_REACHABLE_WAREHOUSE"

    def test_insufficient_reason_consistent(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 50)])],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", True)])],
        }
        for path in ALGORITHM_PATHS:
            unmet = client.post(path, json=payload).json()["data"]["unmet"]
            assert unmet[0]["reason"] == "INSUFFICIENT_TOTAL_STOCK"

    def test_unverified_reason_consistent(self, client):
        payload = {
            "disasterId": "d1",
            "nodes": [node("W"), node("S")],
            "edges": [edge("r1", "W", "S", 5, 10)],
            "warehouses": [warehouse("w1", "W", [("food", 100)])],
            "shelters": [shelter("s1", "S", [("food", 100, "HIGH", False)])],
        }
        for path in ALGORITHM_PATHS:
            skipped = client.post(path, json=payload).json()["data"]["skipped"]
            assert skipped[0]["reason"] == "DEMAND_UNVERIFIED"
