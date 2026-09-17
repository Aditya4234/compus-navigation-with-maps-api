from pydantic import BaseModel, ConfigDict, field_validator
from typing import Optional
from datetime import datetime
from app.models.location import LocationCategory, LocationSource, VerificationStatus

__all__ = [
    "LocationCategory",
    "LocationSource",
    "VerificationStatus",
    "LocationCreate",
    "LocationCaptureCreate",
    "LocationVerifyRequest",
    "LocationUpdate",
    "LocationResponse",
    "NearestLocationResponse",
]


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


class LocationCreate(BaseModel):
    name: str
    category: LocationCategory = LocationCategory.OTHER
    description: Optional[str] = None
    building_id: Optional[int] = None
    room_id: Optional[int] = None
    floor_id: Optional[int] = None
    floor: Optional[str] = None
    latitude: float
    longitude: float
    accuracy_meters: Optional[float] = None
    altitude: Optional[float] = None
    source: LocationSource = LocationSource.MANUAL
    captured_at: Optional[datetime] = None
    verification_status: VerificationStatus = VerificationStatus.UNVERIFIED
    marker_color: str = "yellow"
    phone: Optional[str] = None
    opening_hours: Optional[str] = None
    is_featured: bool = False
    is_active: bool = True

    @field_validator("latitude")
    @classmethod
    def _valid_lat(cls, v: float) -> float:
        return _check_latitude(v)

    @field_validator("longitude")
    @classmethod
    def _valid_lng(cls, v: float) -> float:
        return _check_longitude(v)

    @field_validator("accuracy_meters")
    @classmethod
    def _valid_acc(cls, v: Optional[float]) -> Optional[float]:
        return _check_accuracy(v)


class LocationCaptureCreate(BaseModel):
    """Field-capture contract for a future mobile/web capture client.

    Capture and verification are separate concepts: this schema deliberately
    has NO verification_status / verified_at / verified_by fields. Captures
    always enter the system as FIELD_CAPTURED and can only become VERIFIED
    through the admin verification endpoint.
    """

    name: str
    category: LocationCategory = LocationCategory.OTHER
    description: Optional[str] = None
    building_id: Optional[int] = None
    floor_id: Optional[int] = None
    room_id: Optional[int] = None
    floor: Optional[str] = None
    latitude: float
    longitude: float
    accuracy_meters: Optional[float] = None
    altitude: Optional[float] = None
    source: LocationSource = LocationSource.GPS
    captured_at: Optional[datetime] = None

    model_config = ConfigDict(extra="forbid")

    @field_validator("latitude")
    @classmethod
    def _valid_lat(cls, v: float) -> float:
        return _check_latitude(v)

    @field_validator("longitude")
    @classmethod
    def _valid_lng(cls, v: float) -> float:
        return _check_longitude(v)

    @field_validator("accuracy_meters")
    @classmethod
    def _valid_acc(cls, v: Optional[float]) -> Optional[float]:
        return _check_accuracy(v)


class LocationVerifyRequest(BaseModel):
    """Admin verification decision. Only admins may call the verify endpoint."""

    verification_status: VerificationStatus


class LocationUpdate(BaseModel):
    """Ordinary location edits.

    NOTE: verification_status / verified_at / verified_by are intentionally
    absent. Verification state can only change via the admin verify endpoint,
    so an ordinary edit can never silently mark data as verified.
    """

    name: Optional[str] = None
    category: Optional[LocationCategory] = None
    description: Optional[str] = None
    building_id: Optional[int] = None
    room_id: Optional[int] = None
    floor_id: Optional[int] = None
    floor: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    accuracy_meters: Optional[float] = None
    altitude: Optional[float] = None
    source: Optional[LocationSource] = None
    captured_at: Optional[datetime] = None
    marker_color: Optional[str] = None
    phone: Optional[str] = None
    opening_hours: Optional[str] = None
    is_featured: Optional[bool] = None
    is_active: Optional[bool] = None

    model_config = ConfigDict(extra="forbid")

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


class LocationResponse(BaseModel):
    id: int
    name: str
    slug: Optional[str] = None
    category: LocationCategory
    description: Optional[str] = None
    building_id: Optional[int] = None
    room_id: Optional[int] = None
    floor_id: Optional[int] = None
    floor: Optional[str] = None
    latitude: float
    longitude: float
    accuracy_meters: Optional[float] = None
    altitude: Optional[float] = None
    source: LocationSource = LocationSource.MANUAL
    captured_at: Optional[datetime] = None
    verification_status: VerificationStatus = VerificationStatus.UNVERIFIED
    verified_at: Optional[datetime] = None
    verified_by: Optional[int] = None
    captured_by: Optional[int] = None
    marker_color: str = "yellow"
    phone: Optional[str] = None
    opening_hours: Optional[str] = None
    is_featured: bool
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class NearestLocationResponse(BaseModel):
    location: LocationResponse
    distance_meters: float

    class Config:
        from_attributes = True
