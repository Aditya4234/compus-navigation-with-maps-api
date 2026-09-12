from fastapi import APIRouter
from sqlalchemy import text
from app.db.database import engine
from app.core.config import settings

router = APIRouter(prefix="/health", tags=["Health"])

def _payload(db_ok: bool):
    return {
        "status": "ok" if db_ok else "degraded",
        "service": "campusnav-backend",
        "env": settings.APP_ENV,
        "database": "up" if db_ok else "down",
    }

def _db_ok() -> bool:
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False

@router.get("")
def health_check():
    ok = _db_ok()
    return _payload(ok)

@router.get("/")
def health_slash():
    return health_check()
