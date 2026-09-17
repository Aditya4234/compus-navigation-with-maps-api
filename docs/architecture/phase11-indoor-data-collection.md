# Phase 11: Indoor Data Collection & Floor-Plan Calibration

## Status: COMPLETE (Infrastructure) / BLOCKED (Production Indoor Navigation)

## Overview

Phase 11 establishes the infrastructure for collecting, importing, calibrating, and verifying real MUIT indoor building data. The implementation provides a complete workflow from data collection through calibration to verified indoor routing readiness.

**Production indoor navigation remains BLOCKED** because genuine physical indoor data (floor plans, entrance GPS, indoor waypoints, calibration points) has not yet been collected from MUIT.

## What Was Built

### Backend
- **CalibrationPoint model** (`calibration_points` table) with GPS and canvas coordinates, provenance, verification lifecycle
- **Affine transform service** supporting 2-point similarity and 3+ point least-squares affine transforms
- **Calibration API** (9 endpoints) for CRUD, batch operations, status, and GPS↔canvas transformation
- **Extended graph validation** with Phase 11 checks: calibration status, floor plan status, vertical transitions, accessibility, building entrances, disconnected indoor graphs

### Frontend
- **Admin Calibration UI** (`/admin/calibration`) for managing calibration points per building/floor
- **Calibration API client** with full CRUD, batch, status, and transform methods

### Database
- **Migration `b1c2d3e4f5a6`**: Creates `calibration_points` table with all required fields

## Architecture

### Calibration Point Lifecycle

```
Collection → Import → Review → Verify
   ↓           ↓        ↓        ↓
UNKNOWN    IMPORTED  REVIEWED  VERIFIED
```

### GPS ↔ Canvas Transform

1. Admin adds 2+ calibration points linking GPS (WGS84) to canvas (pixel) coordinates
2. System fits an affine transform (least squares for 3+ points, similarity for 2)
3. Transform enables GPS→canvas and canvas→GPS conversion
4. Residual error computed to assess accuracy

### Indoor Routing Safety

Geometric indoor routing is only enabled when:
- Floor has sufficient calibration points (≥2)
- Transform fits successfully
- Nodes have physical x/y coordinates
- Edges have measured distances
- Graph validation passes

Logical-only edges remain excluded from physical routing.

## Key Files

| File | Purpose |
|------|---------|
| `app/models/indoor.py` | CalibrationPoint model |
| `app/schemas/indoor.py` | Calibration schemas |
| `app/api/calibration.py` | Calibration API endpoints |
| `app/services/calibration_service.py` | Affine transform engine |
| `app/services/graph_validator.py` | Extended validation |
| `frontend/src/app/admin/calibration/page.tsx` | Admin calibration UI |
| `frontend/src/lib/api.ts` | Calibration API client |
| `tests/test_phase11_calibration.py` | 30+ test cases |

## Production Readiness

For each pilot building/floor, classify as:

| Status | Meaning |
|--------|---------|
| **BLOCKED** | Required real-world information unavailable |
| **PARTIAL** | Genuine data exists but some physical information missing |
| **READY** | Floor plan + room data + indoor coordinates + valid geometric edges + sufficient calibration + provenance + verification |

## Next Steps (Phase 12)

1. Collect genuine MUIT building entrance GPS coordinates
2. Obtain floor plan images from MUIT administration
3. Conduct indoor waypoint survey for first pilot building
4. Create calibration points from field measurements
5. Place indoor navigation nodes on floor plans
6. Measure corridor distances between nodes
7. Enable production indoor routing for verified buildings
