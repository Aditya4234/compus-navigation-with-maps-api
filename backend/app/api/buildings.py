from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.models.building import Building
from app.models.indoor import Floor
from app.schemas.building import BuildingCreate, BuildingUpdate, BuildingResponse
from app.schemas.indoor import FloorResponse
from app.core.deps import require_admin
from app.models.user import User

router = APIRouter(prefix="/buildings", tags=["Buildings"])

@router.get("", response_model=List[BuildingResponse])
def list_buildings(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(Building).offset(skip).limit(limit).all()

@router.get("/{building_id}", response_model=BuildingResponse)
def get_building(building_id: int, db: Session = Depends(get_db)):
    b = db.query(Building).filter(Building.id == building_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Building not found")
    return b

@router.post("", response_model=BuildingResponse)
def create_building(payload: BuildingCreate, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    existing = db.query(Building).filter(Building.code == payload.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Building code already exists")
    b = Building(**payload.model_dump())
    db.add(b)
    db.commit()
    db.refresh(b)
    return b

@router.put("/{building_id}", response_model=BuildingResponse)
def update_building(building_id: int, payload: BuildingUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    b = db.query(Building).filter(Building.id == building_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Building not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(b, k, v)
    db.commit()
    db.refresh(b)
    return b

@router.delete("/{building_id}")
def delete_building(building_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    b = db.query(Building).filter(Building.id == building_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Building not found")
    db.delete(b)
    db.commit()
    return {"success": True}

@router.get("/{building_id}/floors", response_model=List[FloorResponse])
def get_building_floors(building_id: int, db: Session = Depends(get_db)):
    b = db.query(Building).filter(Building.id == building_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Building not found")
    return db.query(Floor).filter(Floor.building_id == building_id).order_by(Floor.floor_number).all()
