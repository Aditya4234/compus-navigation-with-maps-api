"""Phase 11: Calibration points API for indoor floor plan GPS↔canvas calibration."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel

from app.db.database import get_db
from app.models.indoor import CalibrationPoint, Floor
from app.models.user import User
from app.core.deps import require_admin
from app.schemas.indoor import CalibrationPointCreate, CalibrationPointUpdate, CalibrationPointResponse
from app.services.calibration_service import (
    AffineTransform, validate_calibration_points, CalibrationError
)

router = APIRouter(prefix="/calibration", tags=["Calibration"])


class CalibrationStatusResponse(BaseModel):
    floor_id: int
    point_count: int
    min_required: int
    status: str  # INCOMPLETE, READY, VERIFIED
    points: List[CalibrationPointResponse]
    transform_fitted: bool
    residual: Optional[float] = None


class TransformRequest(BaseModel):
    gps_latitude: float
    gps_longitude: float


class TransformResponse(BaseModel):
    canvas_x: float
    canvas_y: float
    residual: Optional[float] = None


class InverseTransformRequest(BaseModel):
    canvas_x: float
    canvas_y: float


class InverseTransformResponse(BaseModel):
    gps_latitude: float
    gps_longitude: float


@router.get("/floors/{floor_id}/points", response_model=List[CalibrationPointResponse])
def list_calibration_points(floor_id: int, db: Session = Depends(get_db)):
    """List all calibration points for a floor."""
    floor = db.query(Floor).filter(Floor.id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    points = db.query(CalibrationPoint).filter(
        CalibrationPoint.floor_id == floor_id,
        CalibrationPoint.is_active == True
    ).order_by(CalibrationPoint.identifier).all()
    return points


@router.post("/floors/{floor_id}/points", response_model=CalibrationPointResponse)
def create_calibration_point(
    floor_id: int,
    payload: CalibrationPointCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Create a calibration point for a floor. Requires admin."""
    floor = db.query(Floor).filter(Floor.id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    if payload.floor_id != floor_id:
        raise HTTPException(status_code=400, detail="floor_id mismatch")

    # Check duplicate identifier
    existing = db.query(CalibrationPoint).filter(
        CalibrationPoint.floor_id == floor_id,
        CalibrationPoint.identifier == payload.identifier,
        CalibrationPoint.is_active == True
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Calibration point '{payload.identifier}' already exists for this floor")

    point = CalibrationPoint(
        floor_id=floor_id,
        identifier=payload.identifier,
        gps_latitude=payload.gps_latitude,
        gps_longitude=payload.gps_longitude,
        canvas_x=payload.canvas_x,
        canvas_y=payload.canvas_y,
        description=payload.description,
        source=payload.source,
        provenance=payload.provenance,
        verification_status=payload.verification_status,
    )
    db.add(point)
    db.commit()
    db.refresh(point)
    return point


@router.put("/floors/{floor_id}/points/{point_id}", response_model=CalibrationPointResponse)
def update_calibration_point(
    floor_id: int,
    point_id: int,
    payload: CalibrationPointUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Update a calibration point. Requires admin."""
    point = db.query(CalibrationPoint).filter(
        CalibrationPoint.id == point_id,
        CalibrationPoint.floor_id == floor_id,
    ).first()
    if not point:
        raise HTTPException(status_code=404, detail="Calibration point not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(point, field, value)
    db.commit()
    db.refresh(point)
    return point


@router.delete("/floors/{floor_id}/points/{point_id}")
def delete_calibration_point(
    floor_id: int,
    point_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Soft-delete a calibration point. Requires admin."""
    point = db.query(CalibrationPoint).filter(
        CalibrationPoint.id == point_id,
        CalibrationPoint.floor_id == floor_id,
    ).first()
    if not point:
        raise HTTPException(status_code=404, detail="Calibration point not found")

    point.is_active = False
    db.commit()
    return {"success": True, "message": f"Calibration point '{point.identifier}' deleted"}


@router.post("/floors/{floor_id}/verify/{point_id}")
def verify_calibration_point(
    floor_id: int,
    point_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Verify a calibration point. Requires admin."""
    point = db.query(CalibrationPoint).filter(
        CalibrationPoint.id == point_id,
        CalibrationPoint.floor_id == floor_id,
    ).first()
    if not point:
        raise HTTPException(status_code=404, detail="Calibration point not found")

    point.verification_status = "VERIFIED"
    point.verified_by = admin.id
    from datetime import datetime, timezone
    point.verified_at = datetime.now(timezone.utc)
    db.commit()
    return {"success": True, "message": f"Calibration point '{point.identifier}' verified"}


@router.get("/floors/{floor_id}/status", response_model=CalibrationStatusResponse)
def calibration_status(floor_id: int, db: Session = Depends(get_db)):
    """Get calibration status for a floor."""
    floor = db.query(Floor).filter(Floor.id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    points = db.query(CalibrationPoint).filter(
        CalibrationPoint.floor_id == floor_id,
        CalibrationPoint.is_active == True
    ).order_by(CalibrationPoint.identifier).all()

    point_count = len(points)
    min_required = 2

    # Determine status
    if point_count >= min_required:
        try:
            gps_pts = [(p.gps_latitude, p.gps_longitude) for p in points]
            canvas_pts = [(p.canvas_x, p.canvas_y) for p in points]
            transform = AffineTransform()
            transform.fit_gps_to_canvas(gps_pts, canvas_pts)
            transform_fitted = True
            residual = transform.residual

            all_verified = all(p.verification_status == "VERIFIED" for p in points)
            status = "VERIFIED" if all_verified else "READY"
        except CalibrationError:
            transform_fitted = False
            residual = None
            status = "INCOMPLETE"
    else:
        transform_fitted = False
        residual = None
        status = "INCOMPLETE"

    return CalibrationStatusResponse(
        floor_id=floor_id,
        point_count=point_count,
        min_required=min_required,
        status=status,
        points=[CalibrationPointResponse.model_validate(p) for p in points],
        transform_fitted=transform_fitted,
        residual=residual,
    )


@router.post("/floors/{floor_id}/transform", response_model=TransformResponse)
def gps_to_canvas(
    floor_id: int,
    payload: TransformRequest,
    db: Session = Depends(get_db),
):
    """Convert GPS coordinates to canvas coordinates using calibration points."""
    points = db.query(CalibrationPoint).filter(
        CalibrationPoint.floor_id == floor_id,
        CalibrationPoint.is_active == True
    ).all()

    if len(points) < 2:
        raise HTTPException(status_code=400, detail="At least 2 calibration points required")

    gps_pts = [(p.gps_latitude, p.gps_longitude) for p in points]
    canvas_pts = [(p.canvas_x, p.canvas_y) for p in points]

    transform = AffineTransform()
    try:
        transform.fit_gps_to_canvas(gps_pts, canvas_pts)
        x, y = transform.gps_to_canvas(payload.gps_latitude, payload.gps_longitude)
    except CalibrationError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return TransformResponse(canvas_x=x, canvas_y=y, residual=transform.residual)


@router.post("/floors/{floor_id}/inverse-transform", response_model=InverseTransformResponse)
def canvas_to_gps(
    floor_id: int,
    payload: InverseTransformRequest,
    db: Session = Depends(get_db),
):
    """Convert canvas coordinates to GPS coordinates using calibration points."""
    points = db.query(CalibrationPoint).filter(
        CalibrationPoint.floor_id == floor_id,
        CalibrationPoint.is_active == True
    ).all()

    if len(points) < 2:
        raise HTTPException(status_code=400, detail="At least 2 calibration points required")

    gps_pts = [(p.gps_latitude, p.gps_longitude) for p in points]
    canvas_pts = [(p.canvas_x, p.canvas_y) for p in points]

    transform = AffineTransform()
    try:
        transform.fit_gps_to_canvas(gps_pts, canvas_pts)
        lat, lng = transform.canvas_to_gps(payload.canvas_x, payload.canvas_y)
    except CalibrationError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return InverseTransformResponse(gps_latitude=lat, gps_longitude=lng)


@router.post("/floors/{floor_id}/batch", response_model=List[CalibrationPointResponse])
def batch_create_calibration_points(
    floor_id: int,
    points: List[CalibrationPointCreate],
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Batch create calibration points. Requires admin."""
    floor = db.query(Floor).filter(Floor.id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    # Validate all points first
    point_dicts = [p.model_dump() for p in points]
    errors = validate_calibration_points(point_dicts)
    if errors:
        raise HTTPException(status_code=400, detail={"errors": errors})

    created = []
    for p in points:
        if p.floor_id != floor_id:
            raise HTTPException(status_code=400, detail=f"floor_id mismatch for point {p.identifier}")

        existing = db.query(CalibrationPoint).filter(
            CalibrationPoint.floor_id == floor_id,
            CalibrationPoint.identifier == p.identifier,
            CalibrationPoint.is_active == True
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail=f"Point '{p.identifier}' already exists")

        point = CalibrationPoint(
            floor_id=floor_id,
            identifier=p.identifier,
            gps_latitude=p.gps_latitude,
            gps_longitude=p.gps_longitude,
            canvas_x=p.canvas_x,
            canvas_y=p.canvas_y,
            description=p.description,
            source=p.source,
            provenance=p.provenance,
            verification_status=p.verification_status,
        )
        db.add(point)
        db.flush()
        db.refresh(point)
        created.append(point)

    db.commit()
    return created
