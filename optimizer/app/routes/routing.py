from fastapi import APIRouter

from app.schemas.road_graph import RouteRequest
from app.services import route_service

router = APIRouter()


@router.post("/route/shortest")
def shortest_route(payload: RouteRequest) -> dict:
    return route_service.find_shortest_route(payload)
