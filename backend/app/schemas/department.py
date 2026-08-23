from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime

class DepartmentCreate(BaseModel):
    name: str
    code: str
    building_id: Optional[int] = None
    floor: Optional[int] = None
    room_id: Optional[int] = None
    description: Optional[str] = None
    contact: Optional[str] = None
    email: Optional[str] = None

class DepartmentUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    building_id: Optional[int] = None
    floor: Optional[int] = None
    room_id: Optional[int] = None
    description: Optional[str] = None
    contact: Optional[str] = None
    email: Optional[str] = None

class DepartmentResponse(BaseModel):
    id: int
    name: str
    code: str
    building_id: Optional[int] = None
    floor: Optional[int] = None
    room_id: Optional[int] = None
    description: Optional[str] = None
    contact: Optional[str] = None
    email: Optional[str] = None
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True
