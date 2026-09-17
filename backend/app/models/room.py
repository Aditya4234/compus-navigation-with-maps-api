from sqlalchemy import Column, Integer, String, Text, Float, ForeignKey, DateTime, Enum, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base
import enum

class RoomType(str, enum.Enum):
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

class Room(Base):
    __tablename__ = "rooms"
    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=False)
    floor_id = Column(Integer, ForeignKey("floors.id"), nullable=True)
    zone_id = Column(Integer, ForeignKey("zones.id"), nullable=True)
    room_number = Column(String(50), nullable=False)
    name = Column(String(200), nullable=True)
    floor = Column(Integer, default=1)
    room_type = Column(Enum(RoomType), default=RoomType.CLASSROOM)
    description = Column(Text, nullable=True)
    capacity = Column(Integer, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    # indoor canvas coords
    x = Column(Float, nullable=True)
    y = Column(Float, nullable=True)
    width = Column(Float, nullable=True)
    height = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    __table_args__ = (
        UniqueConstraint("building_id", "room_number", name="uq_rooms_building_room_number"),
    )

    building = relationship("Building", backref="rooms")
