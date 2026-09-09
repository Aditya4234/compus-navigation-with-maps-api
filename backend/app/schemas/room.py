from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from enum import Enum

class RoomType(str, Enum):
    CLASSROOM = "CLASSROOM"
    COMPUTER_LAB = "COMPUTER_LAB"
    PHYSICS_LAB = "PHYSICS_LAB"
    CHEMISTRY_LAB = "CHEMISTRY_LAB"
    BIOLOGY_LAB = "BIOLOGY_LAB"
    ELECTRONICS_LAB = "ELECTRONICS_LAB"
    MECHANICAL_LAB = "MECHANICAL_LAB"
    CIVIL_LAB = "CIVIL_LAB"
    LABORATORY = "LABORATORY"
    SEMINAR_HALL = "SEMINAR_HALL"
    AUDITORIUM = "AUDITORIUM"
    FACULTY_ROOM = "FACULTY_ROOM"
    HOD_OFFICE = "HOD_OFFICE"
    DEAN_OFFICE = "DEAN_OFFICE"
    OFFICE = "OFFICE"
    MEETING_ROOM = "MEETING_ROOM"
    EXAMINATION_HALL = "EXAMINATION_HALL"
    LIBRARY = "LIBRARY"
    ADMINISTRATION_OFFICE = "ADMINISTRATION_OFFICE"
    RECEPTION = "RECEPTION"
    CAFETERIA = "CAFETERIA"
    MEDICAL_CENTRE = "MEDICAL_CENTRE"
    WASHROOM = "WASHROOM"
    PARKING = "PARKING"
    HOSTEL = "HOSTEL"
    SPORTS_GROUND = "SPORTS_GROUND"
    PRAYER_AREA = "PRAYER_AREA"
    STORE_ROOM = "STORE_ROOM"
    ELEVATOR = "ELEVATOR"
    STAIRCASE = "STAIRCASE"
    EMERGENCY_EXIT = "EMERGENCY_EXIT"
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
