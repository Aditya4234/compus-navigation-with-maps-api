from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.database import get_db
from app.schemas.navigation import NavigationRequest, NavigationResponse, NavigationHistoryResponse
from app.services.maps_service import get_route
from app.models.navigation import NavigationHistory
from app.core.deps import get_current_user, get_current_user_optional
from app.models.user import User

router = APIRouter(prefix="/navigation", tags=["Navigation"])

@router.post("/route", response_model=NavigationResponse)
async def compute_route(payload: NavigationRequest, db: Session = Depends(get_db), current_user: Optional[User] = Depends(get_current_user_optional)):
    # validate coordinates
    if not (-90 <= payload.origin.latitude <= 90) or not (-180 <= payload.origin.longitude <= 180):
        raise HTTPException(status_code=400, detail="Invalid origin coordinates")
    if not (-90 <= payload.destination.latitude <= 90) or not (-180 <= payload.destination.longitude <= 180):
        raise HTTPException(status_code=400, detail="Invalid destination coordinates")
    if payload.origin.latitude == payload.destination.latitude and payload.origin.longitude == payload.destination.longitude:
        raise HTTPException(status_code=400, detail="Origin and destination cannot be same")

    result = await get_route(
        payload.origin.latitude, payload.origin.longitude,
        payload.destination.latitude, payload.destination.longitude,
        payload.travel_mode
    )
    # Save history if user authenticated
    user_id = current_user.id if current_user else None
    history = NavigationHistory(
        user_id=user_id,
        origin_name=payload.origin_name,
        origin_latitude=payload.origin.latitude,
        origin_longitude=payload.origin.longitude,
        destination_name=payload.destination_name,
        destination_latitude=payload.destination.latitude,
        destination_longitude=payload.destination.longitude,
        travel_mode=payload.travel_mode.value,
        distance=result["distance_meters"],
        duration=result["duration_seconds"]
    )
    db.add(history)
    db.commit()

    return NavigationResponse(
        success=True,
        origin=payload.origin_name,
        destination=payload.destination_name,
        distance_meters=result["distance_meters"],
        duration_seconds=result["duration_seconds"],
        distance_text=result["distance_text"],
        duration_text=result["duration_text"],
        travel_mode=payload.travel_mode,
        steps=result["steps"],
        polyline=result["polyline"]
    )

@router.post("/matrix")
async def compute_matrix(payload: dict, db: Session = Depends(get_db)):
    # simple matrix placeholder - for compatibility
    origins = payload.get("origins", [])
    destinations = payload.get("destinations", [])
    travel_mode = payload.get("travel_mode", "WALK")
    # not implemented fully, return empty
    return {"success": True, "origins": origins, "destinations": destinations, "travel_mode": travel_mode}

@router.get("/history", response_model=List[NavigationHistoryResponse])
def get_history(skip: int = 0, limit: int = 50, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(NavigationHistory).filter(NavigationHistory.user_id == current_user.id).order_by(NavigationHistory.created_at.desc())
    return q.offset(skip).limit(limit).all()

@router.delete("/history/{history_id}")
def delete_history(history_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    h = db.query(NavigationHistory).filter(NavigationHistory.id == history_id, NavigationHistory.user_id == current_user.id).first()
    if not h:
        raise HTTPException(status_code=404, detail="History not found")
    db.delete(h)
    db.commit()
    return {"success": True}
