from pydantic import BaseModel, ConfigDict, field_validator
from typing import Optional
from datetime import datetime
from app.models.location import VerificationStatus


class LocationPhotoResponse(BaseModel):
    id: int
    location_id: int
    content_type: str
    size_bytes: int
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    accuracy_meters: Optional[float] = None
    altitude: Optional[float] = None
    captured_at: Optional[datetime] = None
    direction_degrees: Optional[float] = None
    device_info: Optional[str] = None
    photo_type: Optional[str] = None
    description: Optional[str] = None
    verification_status: VerificationStatus = VerificationStatus.UNVERIFIED
    uploaded_by: Optional[int] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PhotoVerifyRequest(BaseModel):
    """Admin-only photo verification decision."""

    verification_status: VerificationStatus

    model_config = ConfigDict(extra="forbid")


def _check_latitude(v: Optional[float]) -> Optional[float]:
    if v is None:
        return v
    if not (-90 <= v <= 90):
        raise ValueError("latitude must be between -90 and 90")
    return v


def _check_longitude(v: Optional[float]) -> Optional[float]:
    if v is None:
        return v
    if not (-180 <= v <= 180):
        raise ValueError("longitude must be between -180 and 180")
    return v


def _check_accuracy(v: Optional[float]) -> Optional[float]:
    if v is None:
        return v
    if v < 0:
        raise ValueError("accuracy_meters cannot be negative (use null when unknown)")
    return v


class PhotoMetadataForm(BaseModel):
    """Optional per-photo metadata sent alongside the multipart file upload."""

    latitude: Optional[float] = None
    longitude: Optional[float] = None
    accuracy_meters: Optional[float] = None
    altitude: Optional[float] = None
    captured_at: Optional[datetime] = None
    direction_degrees: Optional[float] = None
    device_info: Optional[str] = None
    photo_type: Optional[str] = None
    description: Optional[str] = None

    @field_validator("latitude")
    @classmethod
    def _valid_lat(cls, v: Optional[float]) -> Optional[float]:
        return _check_latitude(v)

    @field_validator("longitude")
    @classmethod
    def _valid_lng(cls, v: Optional[float]) -> Optional[float]:
        return _check_longitude(v)

    @field_validator("accuracy_meters")
    @classmethod
    def _valid_acc(cls, v: Optional[float]) -> Optional[float]:
        return _check_accuracy(v)

    @field_validator("direction_degrees")
    @classmethod
    def _valid_dir(cls, v: Optional[float]) -> Optional[float]:
        if v is None:
            return v
        if not (0 <= v < 360):
            raise ValueError("direction_degrees must be in [0, 360)")
        return v
