from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from enum import Enum

class RoomType(str, Enum):
    CLASSROOM = "CLASSROOM"
    LABORATORY = "LABORATORY"
    OFFICE = "OFFICE"
    SEMINAR_HALL = "SEMINAR_HALL"
    MEETING_ROOM = "MEETING_ROOM"
    EXAMINATION_HALL = "EXAMINATION_HALL"
    OTHER = "OTHER"

class RoomCreate(BaseModel):
    building_id: int
    room_number: str
    name: Optional[str] = None
    floor: int = 1
    room_type: RoomType = RoomType.CLASSROOM
    description: Optional[str] = None
    capacity: Optional[int] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class RoomUpdate(BaseModel):
    building_id: Optional[int] = None
    room_number: Optional[str] = None
    name: Optional[str] = None
    floor: Optional[int] = None
    room_type: Optional[RoomType] = None
    description: Optional[str] = None
    capacity: Optional[int] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class RoomResponse(BaseModel):
    id: int
    building_id: int
    room_number: str
    name: Optional[str] = None
    floor: int
    room_type: RoomType
    description: Optional[str] = None
    capacity: Optional[int] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True
