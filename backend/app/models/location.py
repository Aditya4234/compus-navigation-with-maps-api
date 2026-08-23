from sqlalchemy import Column, Integer, String, Text, Float, Boolean, ForeignKey, DateTime, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base
import enum

class LocationCategory(str, enum.Enum):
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

class Location(Base):
    __tablename__ = "locations"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    slug = Column(String(200), unique=True, index=True)
    category = Column(Enum(LocationCategory), default=LocationCategory.OTHER, index=True)
    description = Column(Text, nullable=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=True)
    floor = Column(String(50), nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    phone = Column(String(50), nullable=True)
    opening_hours = Column(String(200), nullable=True)
    is_featured = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    building = relationship("Building", backref="locations")
    room = relationship("Room", backref="locations")
