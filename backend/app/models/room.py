from sqlalchemy import Column, Integer, String, Text, Float, ForeignKey, DateTime, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base
import enum

class RoomType(str, enum.Enum):
    CLASSROOM = "CLASSROOM"
    LABORATORY = "LABORATORY"
    OFFICE = "OFFICE"
    SEMINAR_HALL = "SEMINAR_HALL"
    MEETING_ROOM = "MEETING_ROOM"
    EXAMINATION_HALL = "EXAMINATION_HALL"
    OTHER = "OTHER"

class Room(Base):
    __tablename__ = "rooms"
    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=False)
    room_number = Column(String(50), nullable=False)
    name = Column(String(200), nullable=True)
    floor = Column(Integer, default=1)
    room_type = Column(Enum(RoomType), default=RoomType.CLASSROOM)
    description = Column(Text, nullable=True)
    capacity = Column(Integer, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    building = relationship("Building", backref="rooms")
