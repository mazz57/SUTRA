from fastapi import APIRouter

from app.schemas.allocation import AllocationRequest
from app.services import (
    allocation_service,
    comparison_service,
    cpsat_service,
    proportional_service,
)

router = APIRouter()


@router.post("/allocation/nearest-first")
def nearest_first_allocation(payload: AllocationRequest) -> dict:
    return allocation_service.find_nearest_first_allocation(payload)


@router.post("/allocation/proportional")
def proportional_allocation(payload: AllocationRequest) -> dict:
    return proportional_service.find_proportional_allocation(payload)


@router.post("/allocation/cpsat")
def cpsat_allocation(payload: AllocationRequest) -> dict:
    return cpsat_service.find_cpsat_allocation(payload)


@router.post("/allocation/compare")
def compare_allocation(payload: AllocationRequest) -> dict:
    return comparison_service.compare_algorithms(payload)
