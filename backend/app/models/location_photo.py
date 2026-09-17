from sqlalchemy import Column, Integer, String, Text, Float, Boolean, ForeignKey, DateTime, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base
from app.models.location import VerificationStatus


class LocationPhoto(Base):
    """A field photograph linked to a campus location.

    Binary content is NEVER stored in the database: ``stored_filename`` is a
    server-generated object key inside the configured photo storage backend
    (local directory in dev; object storage later). The client-provided
    filename is kept only as sanitized display metadata.
    """

    __tablename__ = "location_photos"

    id = Column(Integer, primary_key=True, index=True)
    location_id = Column(
        Integer, ForeignKey("locations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stored_filename = Column(String(255), nullable=False, unique=True)
    original_filename = Column(String(255), nullable=True)
    content_type = Column(String(100), nullable=False)
    size_bytes = Column(Integer, nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    accuracy_meters = Column(Float, nullable=True)
    altitude = Column(Float, nullable=True)
    captured_at = Column(DateTime(timezone=True), nullable=True)
    direction_degrees = Column(Float, nullable=True)
    device_info = Column(String(200), nullable=True)
    photo_type = Column(String(50), nullable=True)
    description = Column(Text, nullable=True)
    verification_status = Column(
        Enum(VerificationStatus), default=VerificationStatus.UNVERIFIED, nullable=False, index=True
    )
    uploaded_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    location = relationship("Location", backref="photos")
