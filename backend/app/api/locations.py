from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional
import re
from app.db.database import get_db
from app.models.location import Location
from app.schemas.location import LocationCreate, LocationUpdate, LocationResponse
from app.core.deps import get_current_user, require_admin
from app.models.user import User
from app.services.maps_service import haversine

router = APIRouter(prefix="/locations", tags=["Locations"])

def slugify(name: str) -> str:
    slug = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    return slug

@router.get("", response_model=List[LocationResponse])
def list_locations(
    skip: int = 0, limit: int = 100,
    category: Optional[str] = None,
    building_id: Optional[int] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    q = db.query(Location)
    if category:
        q = q.filter(Location.category == category)
    if building_id:
        q = q.filter(Location.building_id == building_id)
    if is_active is not None:
        q = q.filter(Location.is_active == is_active)
    else:
        # Default: only active for public
        q = q.filter(Location.is_active == True)
    return q.offset(skip).limit(limit).all()

@router.get("/search", response_model=List[LocationResponse])
def search_locations(
    q: str = Query(..., min_length=1),
    category: Optional[str] = None,
    building_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Location).filter(Location.is_active == True)
    # case-insensitive partial match
    ilike = f"%{q}%"
    query = query.filter(or_(
        Location.name.ilike(ilike),
        Location.description.ilike(ilike),
        Location.category.ilike(ilike) if hasattr(Location.category, 'ilike') else False
    ))
    # Fallback for category enum search - handle separately
    # Actually do manual or with category string compare
    # Rebuild if needed: include category name matching
    all_results = query.all()
    # If no results via description/name, try category matching manually
    if not all_results:
        all_locs = db.query(Location).filter(Location.is_active == True).all()
        qlower = q.lower()
        all_results = [l for l in all_locs if qlower in l.name.lower() or (l.description and qlower in l.description.lower()) or qlower in l.category.value.lower()]

    # Apply category filter
    if category:
        all_results = [l for l in all_results if l.category.value == category]
    if building_id:
        all_results = [l for l in all_results if l.building_id == building_id]
    return all_results

@router.get("/nearby", response_model=List[LocationResponse])
def nearby_locations(
    latitude: float,
    longitude: float,
    radius: float = 1000,
    category: Optional[str] = None,
    db: Session = Depends(get_db)
):
    locations = db.query(Location).filter(Location.is_active == True).all()
    if category:
        locations = [l for l in locations if l.category.value == category]
    result = []
    for loc in locations:
        dist = haversine(latitude, longitude, loc.latitude, loc.longitude)
        if dist <= radius:
            result.append((dist, loc))
    result.sort(key=lambda x: x[0])
    return [loc for _, loc in result]

@router.get("/{location_id}", response_model=LocationResponse)
def get_location(location_id: int, db: Session = Depends(get_db)):
    loc = db.query(Location).filter(Location.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found")
    return loc

@router.post("", response_model=LocationResponse)
def create_location(payload: LocationCreate, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    # validate coordinates
    if not (-90 <= payload.latitude <= 90) or not (-180 <= payload.longitude <= 180):
        raise HTTPException(status_code=400, detail="Invalid coordinates")
    slug_base = slugify(payload.name)
    slug = slug_base
    counter = 1
    while db.query(Location).filter(Location.slug == slug).first():
        slug = f"{slug_base}-{counter}"
        counter += 1
    loc = Location(**payload.model_dump(), slug=slug)
    db.add(loc)
    db.commit()
    db.refresh(loc)
    return loc

@router.put("/{location_id}", response_model=LocationResponse)
def update_location(location_id: int, payload: LocationUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    loc = db.query(Location).filter(Location.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found")
    data = payload.model_dump(exclude_unset=True)
    if "latitude" in data and not (-90 <= data["latitude"] <= 90):
        raise HTTPException(status_code=400, detail="Invalid latitude")
    if "longitude" in data and not (-180 <= data["longitude"] <= 180):
        raise HTTPException(status_code=400, detail="Invalid longitude")
    for k, v in data.items():
        setattr(loc, k, v)
    if "name" in data:
        loc.slug = slugify(data["name"])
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
