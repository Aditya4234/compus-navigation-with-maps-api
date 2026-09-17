from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from enum import Enum

class TravelMode(str, Enum):
    WALK = "WALK"
    DRIVE = "DRIVE"
    BICYCLE = "BICYCLE"
    TRANSIT = "TRANSIT"

class Coordinate(BaseModel):
    latitude: float
    longitude: float

class NavigationRequest(BaseModel):
    origin: Coordinate
    destination: Coordinate
    travel_mode: TravelMode = TravelMode.WALK
    origin_name: Optional[str] = None
    destination_name: Optional[str] = None

class RouteStep(BaseModel):
    instruction: str
    distance_meters: float
    duration_seconds: float
    distance_text: str
    duration_text: str

class NavigationResponse(BaseModel):
    success: bool = True
    origin: Optional[str] = None
    destination: Optional[str] = None
    distance_meters: float
    duration_seconds: float
    distance_text: str
    duration_text: str
    travel_mode: TravelMode
    steps: List[RouteStep] = []
    polyline: str = ""

class NavigationHistoryResponse(BaseModel):
    id: int
    origin_name: Optional[str] = None
    origin_latitude: float
    origin_longitude: float
    destination_name: Optional[str] = None
    destination_latitude: float
    destination_longitude: float
    travel_mode: str
    distance: Optional[float] = None
    duration: Optional[float] = None
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True


# Phase 6: Graph-based routing by location IDs
class GraphRouteRequest(BaseModel):
    origin_location_id: int
    destination_location_id: int
    accessible: bool = False
    algorithm: str = "astar"  # astar or dijkstra


class PathCoordinate(BaseModel):
    latitude: float
    longitude: float


class PathLocation(BaseModel):
    location_id: Optional[int] = None
    location_name: Optional[str] = None
    node_id: int


class GraphRouteStep(BaseModel):
    from_node_id: int
    to_node_id: int
    instruction: str
    distance_meters: float
    duration_seconds: float
    distance_text: str
    duration_text: str
    edge_type: str
    floor_change: bool
    accessible: bool


class GraphRouteResponse(BaseModel):
    success: bool
    origin_location_id: Optional[int] = None
    destination_location_id: Optional[int] = None
    origin_location_name: Optional[str] = None
    destination_location_name: Optional[str] = None
    distance_meters: Optional[float] = None
    duration_seconds: Optional[float] = None
    distance_text: Optional[str] = None
    duration_text: Optional[str] = None
    algorithm: Optional[str] = None
    path_node_ids: List[int] = []
    path_coordinates: List[PathCoordinate] = []
    path_locations: List[PathLocation] = []
    steps: List[GraphRouteStep] = []
    floor_changes: int = 0
    stairs_used: bool = False
    elevator_used: bool = False
    is_multibuilding: bool = False
    indoor_outdoor: str = "outdoor"
    error: Optional[str] = None
    detail: Optional[str] = None
