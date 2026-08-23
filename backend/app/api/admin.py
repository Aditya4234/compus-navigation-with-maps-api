from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.database import get_db
from app.core.deps import require_admin
from app.models.user import User
from app.models.location import Location
from app.models.building import Building
from app.models.department import Department
from app.models.navigation import NavigationHistory

router = APIRouter(prefix="/admin", tags=["Admin"])

@router.get("/stats")
def get_stats(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    return {
        "users": db.query(func.count(User.id)).scalar(),
        "buildings": db.query(func.count(Building.id)).scalar(),
        "departments": db.query(func.count(Department.id)).scalar(),
        "locations": db.query(func.count(Location.id)).scalar(),
        "navigation_history": db.query(func.count(NavigationHistory.id)).scalar(),
    }

@router.get("/users")
def list_users(skip: int = 0, limit: int = 50, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    users = db.query(User).offset(skip).limit(limit).all()
    return users

@router.get("/analytics")
def navigation_analytics(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    # Most popular destinations
    popular = db.query(NavigationHistory.destination_name, func.count(NavigationHistory.id).label("count")).group_by(NavigationHistory.destination_name).order_by(func.count(NavigationHistory.id).desc()).limit(5).all()
    recent = db.query(NavigationHistory).order_by(NavigationHistory.created_at.desc()).limit(10).all()
    return {
        "popular_destinations": [{"name": p[0], "count": p[1]} for p in popular],
        "recent_navigations": recent
    }
