from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_user, require_admin
from app.db.database import get_db
from app.models.location import Location
from app.models.location_photo import LocationPhoto
from app.models.user import User
from app.schemas.photo import LocationPhotoResponse, PhotoMetadataForm, PhotoVerifyRequest
from app.services.photo_storage import (
    EXTENSION_BY_TYPE,
    LocalPhotoStorage,
    sanitize_display_filename,
    sniff_image_type,
)

router = APIRouter(prefix="/location-photos", tags=["Location Photos"])


def _storage() -> LocalPhotoStorage:
    return LocalPhotoStorage(settings.PHOTO_STORAGE_DIR)


def _validate_metadata(**kwargs) -> PhotoMetadataForm:
    try:
        return PhotoMetadataForm(**{k: v for k, v in kwargs.items() if v is not None})
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Invalid photo metadata: {e}")


@router.post("/upload", response_model=LocationPhotoResponse, status_code=201)
async def upload_location_photo(
    location_id: int = Form(...),
    file: UploadFile = File(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    accuracy_meters: Optional[float] = Form(None),
    altitude: Optional[float] = Form(None),
    captured_at: Optional[datetime] = Form(None),
    direction_degrees: Optional[float] = Form(None),
    device_info: Optional[str] = Form(None),
    photo_type: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Attach a field photograph to a location.

    Authenticated users only. The file is validated by magic bytes (the
    declared content-type is not trusted), stored under a server-generated
    name, and recorded as UNVERIFIED with the uploader stamped.
    """
    loc = db.query(Location).filter(Location.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found")

    meta = _validate_metadata(
        latitude=latitude, longitude=longitude, accuracy_meters=accuracy_meters,
        altitude=altitude, captured_at=captured_at, direction_degrees=direction_degrees,
        device_info=device_info, photo_type=photo_type, description=description,
    )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(data) > settings.PHOTO_MAX_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File too large (max {settings.PHOTO_MAX_BYTES // (1024 * 1024)} MB)",
        )
    sniffed = sniff_image_type(data)
    if sniffed is None or sniffed not in settings.photo_allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image type. Allowed: {', '.join(settings.photo_allowed_types)}",
        )

    storage = _storage()
    key = storage.save(data, EXTENSION_BY_TYPE[sniffed])
    try:
        photo = LocationPhoto(
            location_id=location_id,
            stored_filename=key,
            original_filename=sanitize_display_filename(file.filename),
            content_type=sniffed,
            size_bytes=len(data),
            latitude=meta.latitude,
            longitude=meta.longitude,
            accuracy_meters=meta.accuracy_meters,
            altitude=meta.altitude,
            captured_at=meta.captured_at,
            direction_degrees=meta.direction_degrees,
            device_info=(meta.device_info[:200] if meta.device_info else None),
            photo_type=(meta.photo_type[:50] if meta.photo_type else None),
            description=meta.description,
            uploaded_by=current_user.id,
        )
        db.add(photo)
        db.commit()
        db.refresh(photo)
    except Exception:
        db.rollback()
        storage.delete(key)
        raise
    return photo


@router.get("", response_model=List[LocationPhotoResponse])
def list_location_photos(
    location_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List photo metadata. Authenticated users only; file bytes need the
    per-photo file endpoint. Never exposes storage paths."""
    q = db.query(LocationPhoto).order_by(LocationPhoto.created_at.desc())
    if location_id is not None:
        q = q.filter(LocationPhoto.location_id == location_id)
    return q.offset(skip).limit(min(limit, 100)).all()


@router.get("/{photo_id}/file")
def download_location_photo(
    photo_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Stream photo bytes. Authenticated users only; URL carries the photo id,
    never a filesystem path."""
    photo = db.query(LocationPhoto).filter(LocationPhoto.id == photo_id).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    storage = _storage()
    try:
        storage.open(photo.stored_filename).close()
    except (FileNotFoundError, ValueError, OSError):
        raise HTTPException(status_code=404, detail="Photo file missing")
    return FileResponse(
        storage._resolve(photo.stored_filename),
        media_type=photo.content_type,
        filename=photo.original_filename or f"photo-{photo.id}",
    )


@router.post("/{photo_id}/verify", response_model=LocationPhotoResponse)
def verify_location_photo(
    photo_id: int,
    payload: PhotoVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Admin-only photo verification transition."""
    photo = db.query(LocationPhoto).filter(LocationPhoto.id == photo_id).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    photo.verification_status = payload.verification_status
    db.commit()
    db.refresh(photo)
    return photo


@router.delete("/{photo_id}")
def delete_location_photo(
    photo_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a photo (uploader or admin). Removes the DB row and the file."""
    photo = db.query(LocationPhoto).filter(LocationPhoto.id == photo_id).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    if current_user.role.value != "ADMIN" and photo.uploaded_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this photo")
    _storage().delete(photo.stored_filename)
    db.delete(photo)
    db.commit()
    return {"success": True, "message": "Photo deleted"}
