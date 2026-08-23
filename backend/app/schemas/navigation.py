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
