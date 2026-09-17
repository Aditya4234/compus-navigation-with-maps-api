"""Phase 7: Admin data quality dashboard endpoint."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.core.deps import require_admin
from app.services.data_quality import run_data_quality_audit
from app.services.graph_validator import validate_graph

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/quality-dashboard")
def quality_dashboard(db: Session = Depends(get_db), _admin=Depends(require_admin)):
    """Data quality dashboard. Admin only."""
    dq = run_data_quality_audit(db)
    gv = validate_graph(db)

    return {
        "locations": dq.stats,
        "graph": gv.stats,
        "errors": dq.errors,
        "warnings": dq.warnings[:20],
        "duplicate_pairs": dq.duplicate_pairs[:10],
        "graph_ok": gv.ok,
        "data_quality_ok": dq.ok,
    }
