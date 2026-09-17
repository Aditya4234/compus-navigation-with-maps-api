from sqlalchemy import Column, Integer, String, Text, Float, Boolean, ForeignKey, DateTime, Enum, CheckConstraint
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
    CANTEEN = "CANTEEN"
    PARKING = "PARKING"
    MEDICAL = "MEDICAL"
    SPORTS = "SPORTS"
    ADMINISTRATION = "ADMINISTRATION"
    EXAMINATION = "EXAMINATION"
    OFFICE = "OFFICE"
    AUDITORIUM = "AUDITORIUM"
    GATE = "GATE"
    ENTRANCE = "ENTRANCE"
    WASHROOM = "WASHROOM"
    ATM = "ATM"
    SECURITY = "SECURITY"
    PATH = "PATH"
    LANDMARK = "LANDMARK"
    OTHER = "OTHER"

class LocationSource(str, enum.Enum):
    """Where a location's coordinates came from.

    MANUAL: entered by hand (admin map picker, typed coordinates).
    GPS: captured on-site with a GPS device (phone / dedicated receiver).
    IMPORTED: bulk-imported from an institutional dataset (must still be verified).
    GOOGLE_MAPS_REFERENCE: cross-checked against Google Maps satellite/basemap
        as a *reference only*. Never copy Google's proprietary place data
        into this database; our stored coordinates must be our own observations.
    OTHER: any other source; describe it in the location description.
    """
    MANUAL = "MANUAL"
    GPS = "GPS"
    IMPORTED = "IMPORTED"
    GOOGLE_MAPS_REFERENCE = "GOOGLE_MAPS_REFERENCE"
    OTHER = "OTHER"

class VerificationStatus(str, enum.Enum):
    """Verification lifecycle for a location record.

    UNVERIFIED: default. Includes all pre-Phase-2 demo/seed rows.
    FIELD_CAPTURED: GPS observed on-site and submitted, awaiting review.
    REVIEWED: an admin has reviewed the capture but not fully verified it.
    VERIFIED: admin-confirmed real-world data, safe to treat as authoritative.
    """
    UNVERIFIED = "UNVERIFIED"
    FIELD_CAPTURED = "FIELD_CAPTURED"
    REVIEWED = "REVIEWED"
    VERIFIED = "VERIFIED"

class Location(Base):
    __tablename__ = "locations"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    slug = Column(String(200), unique=True, index=True)
    category = Column(Enum(LocationCategory), default=LocationCategory.OTHER, index=True)
    description = Column(Text, nullable=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=True)
    floor_id = Column(Integer, ForeignKey("floors.id"), nullable=True)
    floor = Column(String(50), nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    accuracy_meters = Column(Float, nullable=True)
    altitude = Column(Float, nullable=True)
    source = Column(Enum(LocationSource), default=LocationSource.MANUAL, nullable=False, index=True)
    captured_at = Column(DateTime(timezone=True), nullable=True)
    verification_status = Column(Enum(VerificationStatus), default=VerificationStatus.UNVERIFIED, nullable=False, index=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    verified_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    captured_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    phone = Column(String(50), nullable=True)
    opening_hours = Column(String(200), nullable=True)
    marker_color = Column(String(20), default="yellow")
    is_featured = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    __table_args__ = (
        CheckConstraint("latitude >= -90 AND latitude <= 90", name="ck_locations_latitude_range"),
        CheckConstraint("longitude >= -180 AND longitude <= 180", name="ck_locations_longitude_range"),
        CheckConstraint("accuracy_meters IS NULL OR accuracy_meters >= 0", name="ck_locations_accuracy_non_negative"),
    )

    building = relationship("Building", backref="locations")
    room = relationship("Room", backref="locations")
