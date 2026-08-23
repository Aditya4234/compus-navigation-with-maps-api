from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class BuildingCreate(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    latitude: float
    longitude: float
    floors: int = 1
    image_url: Optional[str] = None
    is_active: bool = True

class BuildingUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    floors: Optional[int] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None

class BuildingResponse(BaseModel):
    id: int
    name: str
    code: str
    description: Optional[str] = None
    latitude: float
    longitude: float
    floors: int
    image_url: Optional[str] = None
    is_active: bool
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True
