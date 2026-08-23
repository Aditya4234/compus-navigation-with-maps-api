from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from enum import Enum

class LocationCategory(str, Enum):
    BUILDING = "BUILDING"
    DEPARTMENT = "DEPARTMENT"
    CLASSROOM = "CLASSROOM"
    LABORATORY = "LABORATORY"
    LIBRARY = "LIBRARY"
    HOSTEL = "HOSTEL"
    FOOD = "FOOD"
    PARKING = "PARKING"
    MEDICAL = "MEDICAL"
    SPORTS = "SPORTS"
    ADMINISTRATION = "ADMINISTRATION"
    EXAMINATION = "EXAMINATION"
    OTHER = "OTHER"

class LocationCreate(BaseModel):
    name: str
    category: LocationCategory = LocationCategory.OTHER
    description: Optional[str] = None
    building_id: Optional[int] = None
    room_id: Optional[int] = None
    floor: Optional[str] = None
    latitude: float
    longitude: float
    phone: Optional[str] = None
    opening_hours: Optional[str] = None
    is_featured: bool = False
    is_active: bool = True

class LocationUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[LocationCategory] = None
    description: Optional[str] = None
    building_id: Optional[int] = None
    room_id: Optional[int] = None
    floor: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    phone: Optional[str] = None
    opening_hours: Optional[str] = None
    is_featured: Optional[bool] = None
    is_active: Optional[bool] = None

class LocationResponse(BaseModel):
    id: int
    name: str
    slug: str
    category: LocationCategory
    description: Optional[str] = None
    building_id: Optional[int] = None
    room_id: Optional[int] = None
    floor: Optional[str] = None
    latitude: float
    longitude: float
    phone: Optional[str] = None
    opening_hours: Optional[str] = None
    is_featured: bool
    is_active: bool
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True
