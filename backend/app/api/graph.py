"""Phase 6: Graph validation API endpoint."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.core.deps import require_admin
from app.services.graph_validator import validate_graph

router = APIRouter(prefix="/graph", tags=["Graph"])


@router.get("/validate")
def validate_nav_graph(db: Session = Depends(get_db), _admin=Depends(require_admin)):
    """Validate navigation graph integrity. Admin only."""
    result = validate_graph(db)
    return {
        "success": result.ok,
        "stats": result.stats,
        "errors": result.errors,
        "warnings": result.warnings,
        "summary": result.summary(),
    }
