from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.road_graph import RoadEdgeIn, RoadNodeIn

ShelterPriority = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]


class InventoryIn(BaseModel):
    resourceId: str = Field(min_length=1)
    availableQuantity: int = Field(ge=0)


class WarehouseIn(BaseModel):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    # Location of the warehouse: the road node it is situated at. Coordinates
    # live on the node, so there is one source of geographic truth.
    nodeId: str = Field(min_length=1)
    inventory: list[InventoryIn] = Field(default_factory=list)


class DemandIn(BaseModel):
    resourceId: str = Field(min_length=1)
    requiredQuantity: int = Field(gt=0)
    priority: ShelterPriority = "MEDIUM"
    isVerified: bool = True


class ShelterIn(BaseModel):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    nodeId: str = Field(min_length=1)
    demands: list[DemandIn] = Field(default_factory=list)


class AllocationRequest(BaseModel):
    # One disaster's road network plus its warehouses and shelters, supplied
    # by the Express backend. The optimizer stays stateless with no database
    # access, and inventory is never persisted or deducted anywhere.
    disasterId: str = Field(min_length=1)
    nodes: list[RoadNodeIn]
    edges: list[RoadEdgeIn] = Field(default_factory=list)
    warehouses: list[WarehouseIn]
    shelters: list[ShelterIn]
