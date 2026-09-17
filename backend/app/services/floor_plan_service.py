"""Floor plan storage service — extends the existing PhotoStorage pattern for floor plans."""
import os
import uuid
from typing import BinaryIO, Optional
from sqlalchemy.orm import Session
from app.models.indoor import Floor, FloorPlanStatus
from app.core.config import settings


class FloorPlanStorage:
    """Pluggable floor plan storage. Local filesystem for dev; swap for S3/R2 in production."""

    def __init__(self, root: str):
        self.root = root
        os.makedirs(root, exist_ok=True)

    def save(self, data: bytes, extension: str) -> str:
        """Save floor plan file, return server-generated storage key."""
        key = f"floorplan_{uuid.uuid4().hex}{extension}"
        path = os.path.join(self.root, key)
        with open(path, "wb") as f:
            f.write(data)
        return key

    def open(self, key: str) -> BinaryIO:
        """Open a stored floor plan for reading."""
        path = self._resolve(key)
        return open(path, "rb")

    def delete(self, key: str) -> None:
        """Delete a stored floor plan."""
        path = self._resolve(key)
        try:
            os.remove(path)
        except FileNotFoundError:
            pass

    def _resolve(self, key: str) -> str:
        """Resolve storage key to filesystem path. Rejects path traversal."""
        if "/" in key or "\\" in key or ".." in key:
            raise ValueError(f"Invalid storage key: {key}")
        return os.path.join(self.root, key)


def get_floor_plan_storage() -> FloorPlanStorage:
    """Get the floor plan storage instance."""
    return FloorPlanStorage(settings.PHOTO_STORAGE_DIR)


ALLOWED_MIME_TYPES = {
    "image/svg+xml": ".svg",
    "image/png": ".png",
    "image/jpeg": ".jpg",
}

MAX_FLOOR_PLAN_SIZE = 5 * 1024 * 1024  # 5 MB


def sniff_floor_plan_type(data: bytes) -> Optional[str]:
    """Detect floor plan format from magic bytes."""
    if data[:5] == b"<?xml" or data[:4] == b"<svg":
        return "image/svg+xml"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    return None


def validate_floor_plan(data: bytes, content_type: str) -> Optional[str]:
    """Validate floor plan upload. Returns error message or None if valid."""
    if len(data) > MAX_FLOOR_PLAN_SIZE:
        return f"Floor plan exceeds maximum size of {MAX_FLOOR_PLAN_SIZE // (1024*1024)} MB"
    if content_type not in ALLOWED_MIME_TYPES:
        return f"Unsupported format. Allowed: {', '.join(ALLOWED_MIME_TYPES.keys())}"
    detected = sniff_floor_plan_type(data)
    if detected != content_type:
        return f"File content does not match declared type {content_type}"
    return None


def import_floor_plan(
    db: Session,
    floor_id: int,
    data: bytes,
    content_type: str,
    user_id: int,
) -> Floor:
    """Import a floor plan file for an existing floor record.
    
    Does NOT create the Floor record — it must already exist.
    Does NOT fabricate any indoor data.
    Sets status to IMPORTED (not VERIFIED).
    """
    error = validate_floor_plan(data, content_type)
    if error:
        raise ValueError(error)

    floor = db.query(Floor).filter(Floor.id == floor_id).first()
    if not floor:
        raise ValueError(f"Floor {floor_id} not found")

    storage = get_floor_plan_storage()
    ext = ALLOWED_MIME_TYPES[content_type]

    # Delete old file if replacing
    if floor.floor_plan_storage_key:
        storage.delete(floor.floor_plan_storage_key)

    key = storage.save(data, ext)
    floor.floor_plan_storage_key = key
    floor.floor_plan_mime = content_type
    floor.floor_plan_size_bytes = len(data)
    floor.version = (floor.version or 1) + 1
    floor.verification_status = FloorPlanStatus.IMPORTED
    from sqlalchemy.sql import func
    floor.imported_at = func.now()
    db.commit()
    db.refresh(floor)
    return floor


def update_calibration(
    db: Session,
    floor_id: int,
    calibration_data: dict,
) -> Floor:
    """Update calibration data for a floor.
    
    calibration_data format:
    {
        "points": [
            {"canvas": [x, y], "gps": [lat, lng]},
            {"canvas": [x, y], "gps": [lat, lng]}
        ],
        "transform": "affine"
    }
    
    Does NOT fabricate calibration points.
    """
    floor = db.query(Floor).filter(Floor.id == floor_id).first()
    if not floor:
        raise ValueError(f"Floor {floor_id} not found")

    points = calibration_data.get("points", [])
    if len(points) < 2:
        raise ValueError("At least 2 calibration points required")

    for p in points:
        if "canvas" not in p or "gps" not in p:
            raise ValueError("Each point must have 'canvas' [x,y] and 'gps' [lat,lng]")
        canvas = p["canvas"]
        gps = p["gps"]
        if len(canvas) != 2 or len(gps) != 2:
            raise ValueError("canvas and gps must be [value, value]")
        if not (-90 <= gps[0] <= 90) or not (-180 <= gps[1] <= 180):
            raise ValueError(f"Invalid GPS coordinates: {gps}")

    floor.calibration_data = calibration_data
    db.commit()
    db.refresh(floor)
    return floor
