from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional
from datetime import datetime, timezone
import re
from app.db.database import get_db
from app.models.location import Location, VerificationStatus as ModelVerificationStatus
from app.schemas.location import (
    LocationCreate,
    LocationCaptureCreate,
    LocationVerifyRequest,
    LocationUpdate,
    LocationResponse,
    NearestLocationResponse,
)
from app.core.deps import get_current_user, require_admin
from app.models.user import User
from app.services.location_service import find_nearest_locations

router = APIRouter(prefix="/locations", tags=["Locations"])

VALID_VERIFICATION_STATUSES = {s.value for s in ModelVerificationStatus}

# Public map safe statuses: VERIFIED and REVIEWED locations are safe for public display.
# UNVERIFIED and FIELD_CAPTURED are excluded from public map by default.
PUBLIC_SAFE_STATUSES = {ModelVerificationStatus.VERIFIED, ModelVerificationStatus.REVIEWED}


def slugify(name: str) -> str:
    slug = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    return slug


def _unique_slug(db: Session, name: str) -> str:
    slug_base = slugify(name)
    slug = slug_base
    counter = 1
    while db.query(Location).filter(Location.slug == slug).first():
        slug = f"{slug_base}-{counter}"
        counter += 1
    return slug


def _check_relations(db: Session, building_id=None, floor_id=None, room_id=None):
    """400 when a supplied building/floor/room id does not exist."""
    from app.models.building import Building
    from app.models.indoor import Floor
    from app.models.room import Room
    if building_id is not None and not db.query(Building).filter(Building.id == building_id).first():
        raise HTTPException(status_code=400, detail=f"Unknown building_id {building_id}")
    if floor_id is not None and not db.query(Floor).filter(Floor.id == floor_id).first():
        raise HTTPException(status_code=400, detail=f"Unknown floor_id {floor_id}")
    if room_id is not None and not db.query(Room).filter(Room.id == room_id).first():
        raise HTTPException(status_code=400, detail=f"Unknown room_id {room_id}")


@router.get("", response_model=List[LocationResponse])
def list_locations(
    skip: int = 0, limit: int = 100,
    category: Optional[str] = None,
    building_id: Optional[int] = None,
    floor_id: Optional[int] = None,
    verification_status: Optional[str] = None,
    source: Optional[str] = None,
    captured_by: Optional[int] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    q = db.query(Location)
    if category:
        q = q.filter(Location.category == category)
    if building_id:
        q = q.filter(Location.building_id == building_id)
    if floor_id:
        q = q.filter(Location.floor_id == floor_id)
    if verification_status:
        if verification_status not in VALID_VERIFICATION_STATUSES:
            raise HTTPException(status_code=400, detail=f"Unknown verification_status {verification_status}")
        q = q.filter(Location.verification_status == verification_status)
    if source:
        q = q.filter(Location.source == source)
    if captured_by:
        q = q.filter(Location.captured_by == captured_by)
    if is_active is not None:
        q = q.filter(Location.is_active == is_active)
    else:
        q = q.filter(Location.is_active == True)
    return q.offset(skip).limit(min(limit, 100)).all()


@router.get("/public", response_model=List[LocationResponse])
def list_public_locations(
    skip: int = 0, limit: int = 200,
    category: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Public map endpoint: only VERIFIED and REVIEWED locations.
    Phase 7 rule: public map must not expose UNVERIFIED or FIELD_CAPTURED data."""
    q = db.query(Location).filter(
        Location.is_active == True,
        Location.verification_status.in_(PUBLIC_SAFE_STATUSES),
    )
    if category:
        q = q.filter(Location.category == category)
    return q.offset(skip).limit(min(limit, 200)).all()

@router.get("/search", response_model=List[LocationResponse])
def search_locations(
    q: str = Query(..., min_length=1),
    category: Optional[str] = None,
    building_id: Optional[int] = None,
    floor_id: Optional[int] = None,
    floor: Optional[str] = None,
    verification_status: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
    skip: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Search locations by name, description, room number, building name, or floor.

    Results are deduplicated and ordered by match quality:
    1. Exact name match (case-insensitive)
    2. Room number match (e.g. query matches Room.room_number)
    3. Name starts with query
    4. Name contains query
    5. Description contains query
    6. Category name contains query
    Within each tier, results are sorted alphabetically by name.
    """
    from app.models.building import Building
    from app.models.room import Room

    qlower = q.lower().strip()
    ilike = f"%{qlower}%"

    # Collect candidates from different match strategies, tagging each with a
    # match_tier for deterministic ordering.
    seen_ids: set[int] = set()
    tiered: list[tuple[int, int, Location]] = []  # (tier, name_lower, location)

    def _add(loc: Location, tier: int):
        if loc.id not in seen_ids:
            seen_ids.add(loc.id)
            tiered.append((tier, loc.name.lower(), loc))

    # --- Tier 1: exact name match (case-insensitive) ---
    exact_name = db.query(Location).filter(
        Location.is_active == True,  # noqa: E712
        Location.name.ilike(qlower),
    ).all()
    for loc in exact_name:
        _add(loc, 1)

    # --- Tier 2: room number match ---
    room_matches = (
        db.query(Location)
        .join(Room, Location.room_id == Room.id, isouter=True)
        .filter(Location.is_active == True)  # noqa: E712
        .filter(Room.room_number.ilike(ilike))
        .all()
    )
    for loc in room_matches:
        _add(loc, 2)

    # --- Tier 3: name starts with query ---
    starts_with = db.query(Location).filter(
        Location.is_active == True,  # noqa: E712
        Location.name.ilike(f"{qlower}%"),
    ).all()
    for loc in starts_with:
        _add(loc, 3)

    # --- Tier 4: name contains query ---
    name_contains = db.query(Location).filter(
        Location.is_active == True,  # noqa: E712
        Location.name.ilike(ilike),
    ).all()
    for loc in name_contains:
        _add(loc, 4)

    # --- Tier 5: description contains query ---
    desc_contains = db.query(Location).filter(
        Location.is_active == True,  # noqa: E712
        Location.description.ilike(ilike),
    ).all()
    for loc in desc_contains:
        _add(loc, 5)

    # --- Tier 6: building name contains query ---
    building_matches = (
        db.query(Location)
        .join(Building, Location.building_id == Building.id, isouter=True)
        .filter(Location.is_active == True)  # noqa: E712
        .filter(Building.name.ilike(ilike))
        .all()
    )
    for loc in building_matches:
        _add(loc, 6)

    # --- Tier 7: floor field contains query ---
    floor_matches = db.query(Location).filter(
        Location.is_active == True,  # noqa: E712
        Location.floor.ilike(ilike),
    ).all()
    for loc in floor_matches:
        _add(loc, 7)

    # --- Tier 8: category name contains query ---
    all_active = db.query(Location).filter(Location.is_active == True).all()  # noqa: E712
    for loc in all_active:
        if qlower in loc.category.value.lower():
            _add(loc, 8)

    # Sort: primary by tier, secondary alphabetically by name
    tiered.sort(key=lambda t: (t[0], t[1]))
    results = [t[2] for t in tiered]

    # Apply post-filters
    if category:
        results = [l for l in results if l.category.value == category]
    if building_id:
        results = [l for l in results if l.building_id == building_id]
    if floor_id:
        results = [l for l in results if l.floor_id == floor_id]
    if floor:
        results = [l for l in results if l.floor and floor.lower() in l.floor.lower()]
    if verification_status:
        if verification_status not in VALID_VERIFICATION_STATUSES:
            raise HTTPException(status_code=400, detail=f"Unknown verification_status {verification_status}")
        results = [l for l in results if l.verification_status.value == verification_status]

    return results[skip:skip + limit]

@router.get("/nearby", response_model=List[LocationResponse])
def nearby_locations(
    latitude: float,
    longitude: float,
    radius: float = 1000,
    category: Optional[str] = None,
    limit: int = 20,
    db: Session = Depends(get_db)
):
    try:
        pairs = find_nearest_locations(
            db, latitude, longitude,
            radius_meters=radius, limit=limit, category=category,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return [loc for loc, _ in pairs]


@router.get("/nearest", response_model=List[NearestLocationResponse])
def nearest_locations(
    latitude: float,
    longitude: float,
    radius: float = 1000,
    limit: int = 20,
    category: Optional[str] = None,
    verification_status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Nearest locations with distance in meters, sorted ascending."""
    try:
        pairs = find_nearest_locations(
            db, latitude, longitude,
            radius_meters=radius, limit=limit,
            category=category, verification_status=verification_status,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return [{"location": loc, "distance_meters": dist} for loc, dist in pairs]


@router.post("/capture", response_model=LocationResponse, status_code=201)
def capture_location(
    payload: LocationCaptureCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Submit a field GPS capture.

    Any authenticated user may capture. The record ALWAYS enters the system
    as FIELD_CAPTURED — the capture schema has no verification fields, so a
    capture can never mark itself verified.
    """
    _check_relations(db, payload.building_id, payload.floor_id, payload.room_id)
    data = payload.model_dump()
    data["captured_at"] = payload.captured_at or datetime.now(timezone.utc)
    loc = Location(
        **data,
        slug=_unique_slug(db, payload.name),
        verification_status=ModelVerificationStatus.FIELD_CAPTURED,
        captured_by=current_user.id,
        is_active=True,
        is_featured=False,
    )
    db.add(loc)
    db.commit()
    db.refresh(loc)
    return loc

@router.get("/{location_id}", response_model=LocationResponse)
def get_location(location_id: int, db: Session = Depends(get_db)):
    loc = db.query(Location).filter(Location.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found")
    return loc

@router.post("", response_model=LocationResponse)
def create_location(payload: LocationCreate, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    _check_relations(db, payload.building_id, payload.floor_id, payload.room_id)
    loc = Location(**payload.model_dump(), slug=_unique_slug(db, payload.name))
    db.add(loc)
    db.commit()
    db.refresh(loc)
    return loc

@router.post("/{location_id}/verify", response_model=LocationResponse)
def verify_location(
    location_id: int,
    payload: LocationVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Admin-only verification transition.

    FIELD_CAPTURED/UNVERIFIED -> REVIEWED -> VERIFIED. Records who verified
    and when. Moving a record back to UNVERIFIED clears the verification
    stamp.
    """
    loc = db.query(Location).filter(Location.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found")
    loc.verification_status = payload.verification_status
    if payload.verification_status in (ModelVerificationStatus.VERIFIED, ModelVerificationStatus.REVIEWED):
        loc.verified_at = datetime.now(timezone.utc)
        loc.verified_by = current_user.id
    else:
        loc.verified_at = None
        loc.verified_by = None
    db.commit()
    db.refresh(loc)
    return loc

@router.put("/{location_id}", response_model=LocationResponse)
def update_location(location_id: int, payload: LocationUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    loc = db.query(Location).filter(Location.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found")
    data = payload.model_dump(exclude_unset=True)
    _check_relations(db, data.get("building_id"), data.get("floor_id"), data.get("room_id"))
    for k, v in data.items():
        setattr(loc, k, v)
    if "name" in data:
        loc.slug = _unique_slug(db, data["name"])
    db.commit()
    db.refresh(loc)
    return loc

@router.delete("/{location_id}")
def delete_location(location_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    loc = db.query(Location).filter(Location.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found")
    db.delete(loc)
    db.commit()
    return {"success": True, "message": "Location deleted"}
