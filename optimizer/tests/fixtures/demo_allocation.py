# DEMO Coastal Flood allocation scenario, mirroring the inventory, demand and
# priority records created by backend/prisma/seed-demo.js. The road network is
# the shared demo fixture so routing and allocation stay consistent.
from tests.fixtures.demo_road_network import DISASTER_ID, DEMO_EDGES, DEMO_NODES

# Resource ids used by the allocation tests.
WATER = "water"
RICE = "rice"
MEDICINE = "medicine"
BLANKET = "blanket"
TARP = "tarp"

# availableQuantity[warehouseId][resourceId]
DEMO_INVENTORY = {
    "wh-central": {WATER: 1400, RICE: 1200, MEDICINE: 120, BLANKET: 400, TARP: 300},
    "wh-north": {WATER: 900, RICE: 800, MEDICINE: 90, BLANKET: 250, TARP: 180},
    "wh-south": {WATER: 700, RICE: 600, MEDICINE: 70, BLANKET: 200, TARP: 150},
}

# requiredQuantity[shelterId][resourceId]
DEMO_DEMANDS = {
    "sh-coastal": {WATER: 500, RICE: 400, MEDICINE: 60, BLANKET: 350, TARP: 250},
    "sh-hall": {WATER: 400, RICE: 300, MEDICINE: 45, BLANKET: 250, TARP: 180},
    "sh-riverside": {WATER: 350, RICE: 250, MEDICINE: 40, BLANKET: 200, TARP: 160},
    "sh-campus": {WATER: 450, RICE: 350, MEDICINE: 55, BLANKET: 300, TARP: 220},
}

# Shelter priority mirrors the seed: demands inherit the shelter priority.
DEMO_SHELTER_PRIORITY = {
    "sh-coastal": "CRITICAL",
    "sh-hall": "HIGH",
    "sh-riverside": "MEDIUM",
    "sh-campus": "HIGH",
}

DEMO_WAREHOUSE_NAMES = {
    "wh-central": "DEMO Warehouse - Central Depot",
    "wh-north": "DEMO Warehouse - North Hub",
    "wh-south": "DEMO Warehouse - South Depot",
}

DEMO_SHELTER_NAMES = {
    "sh-coastal": "DEMO Shelter - Coastal High School",
    "sh-hall": "DEMO Shelter - Community Hall East",
    "sh-riverside": "DEMO Shelter - Riverside Panchayat Building",
    "sh-campus": "DEMO Shelter - Inland College Campus",
}


def demo_allocation_request() -> dict:
    # Fresh copies so tests that mutate the payload never pollute the shared
    # demo fixtures (pytest runs tests in one process).
    return {
        "disasterId": DISASTER_ID,
        "nodes": [dict(node) for node in DEMO_NODES],
        "edges": [dict(edge) for edge in DEMO_EDGES],
        "warehouses": [
            {
                "id": warehouse_id,
                "name": DEMO_WAREHOUSE_NAMES[warehouse_id],
                "nodeId": warehouse_id,
                "inventory": [
                    {"resourceId": resource_id, "availableQuantity": quantity}
                    for resource_id, quantity in sorted(inventory.items())
                ],
            }
            for warehouse_id, inventory in DEMO_INVENTORY.items()
        ],
        "shelters": [
            {
                "id": shelter_id,
                "name": DEMO_SHELTER_NAMES[shelter_id],
                "nodeId": shelter_id,
                "demands": [
                    {
                        "resourceId": resource_id,
                        "requiredQuantity": quantity,
                        "priority": DEMO_SHELTER_PRIORITY[shelter_id],
                        "isVerified": True,
                    }
                    for resource_id, quantity in sorted(demands.items())
                ],
            }
            for shelter_id, demands in DEMO_DEMANDS.items()
        ],
    }
