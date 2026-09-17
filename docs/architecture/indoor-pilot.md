# Indoor Navigation Pilot Status

> Phase 10b — Pilot building selection and indoor navigation readiness report.

---

## 1. Executive Summary

**Pilot Status: BLOCKED (with real MUIT data foundation in place)**

Phase 10b corrected the initial pilot implementation to properly handle real MUIT data:
- **32 real locations** integrated (outdoor only — room numbers, buildings, Main Gate GPS)
- **Room numbers** serve as logical waypoints with building/floor/room hierarchy
- **Main Gate GPS** (26.930497, 80.92855) confirmed as outdoor reference point
- **No indoor coordinates fabricated** — x/y remain NULL until surveyed
- **No indoor distances fabricated** — logical edges have NULL distance
- **IMPORT ≠ VERIFIED** — imported floor plans are IMPORTED, not VERIFIED
- **Test isolation fixed** — all 164/164 tests pass (was 146 with 2 failing)
- **Frontend lint restored** — 198 problems matching Phase 8 baseline

**What remains BLOCKED**: Floor plan files, entrance GPS for indoor buildings, indoor waypoints with coordinates, indoor edge distances, calibration coordinates.

---

## 2. Pilot Building Selection Criteria

### Required Data for a Pilot Building

| Data Type | Minimum Required | Status |
|---|---|---|
| Building entrance GPS | At least 1 entrance per building | ❌ Not surveyed |
| Floor plan files | SVG or PNG for each floor | ❌ Not collected |
| Room list | Room numbers, names, types | ✅ 32 real MUIT locations (101-108, 201-213, 301+) |
| Indoor waypoints | Room entrances, corridor junctions | ❌ Not placed (room numbers serve as logical waypoints without coordinates) |
| Vertical transitions | Stairs, elevators with floor changes | ❌ Not surveyed |
| Calibration points | 2+ GPS-to-canvas references per floor | ❌ Not measured |

### Candidate Buildings

All 10 buildings are equally viable for pilot selection since none has real indoor data:

| Building | Code | Floors | DEMO Data | Real Indoor Data | Pilot Ready |
|---|---|---|---|---|---|
| Academic Block A | BLK-A | 3 | Yes | No | No |
| Academic Block B | BLK-B | 3 | Yes | No | No |
| Academic Block C | BLK-C | 3 | Yes | No | No |
| Admin Block | ADM | 2 | Yes | No | No |
| Library | LIB | 2 | Yes | No | No |
| Auditorium | AUD | 1 | Yes | No | No |
| Cafeteria | CAF | 1 | Yes | No | No |
| Sports Complex | SPT | 1 | Yes | No | No |
| Hostel A | HST-A | 4 | Yes | No | No |
| Hostel B | HST-B | 4 | Yes | No | No |

---

## 3. Implemented Infrastructure (Phase 10)

### Backend

| Component | Location | Description |
|---|---|---|
| FloorPlanStatus enum | `app/models/indoor.py` | 5-state workflow: DRAFT → IMPORTED → REVIEWED → VERIFIED → SUPERSEDED |
| Floor model extensions | `app/models/indoor.py` | 8 new fields: storage key, MIME, size, calibration, version, status, timestamps |
| Alembic migration | `4b77143b79ac` | SQLite-compatible, named FK constraint |
| FloorPlanService | `app/services/floor_plan_service.py` | File validation, storage, import, calibration, MIME sniffing |
| Import endpoint | `POST /floors/{id}/import-floor-plan` | Admin-only, multipart file upload |
| Calibration endpoint | `POST /floors/{id}/calibration` | Admin-only, GPS-to-canvas control points |
| Verify endpoint | `POST /floors/{id}/verify` | Admin-only, workflow state transitions |
| Graph validator | `app/services/graph_validator.py` | Indoor node stats, orphan detection, cross-floor warnings |

### Frontend

| Component | Location | Description |
|---|---|---|
| FloorMap.tsx | `components/indoor/` | Full floor plan viewer with rooms, zones, nodes, edges, route rendering |
| VerticalFloorSelector.tsx | `components/indoor/` | Floor selector for multi-floor buildings |
| floorsAPI extensions | `lib/api.ts` | importFloorPlan, updateCalibration, verify methods |

### Tests

| Test File | Tests | Fixtures |
|---|---|---|
| `tests/test_indoor_phase10.py` | 31 | All use P10_TEST_ / SYNTHETIC_P10_ prefixes |

---

## 4. What's Missing for Pilot

### Priority 1: Real Floor Plans

- Contact MUIT administration for architectural floor plan files
- Acceptable formats: SVG (preferred), PNG (with calibration)
- One floor plan per building floor
- Must include room labels and door positions

### Priority 2: Building Entrance GPS

- Physically visit each building entrance
- Record GPS coordinates (±3m accuracy minimum)
- Store as ENTRANCE-type NavigationNode with both GPS and canvas coordinates

### Priority 3: Indoor Waypoint Survey

- Place ROOM_ENTRANCE nodes at each room door
- Place CORRIDOR_INTERSECTION nodes at corridor junctions
- Place STAIRS/ELEVATOR nodes at vertical transitions
- All placements require floor plan canvas coordinates

### Priority 4: GPS-to-Canvas Calibration

- Identify 2+ control points per floor with known GPS coordinates
- Measure corresponding canvas coordinates on floor plan
- Store in `calibration_data` JSON column
- Implement affine transform code (not yet built)

---

## 5. Import Pipeline End-to-End Flow

```
1. Admin uploads floor plan file
   POST /floors/{id}/import-floor-plan
   → Validates MIME type and file size
   → Stores file via FloorPlanStorage
   → Updates Floor record (storage_key, mime, size, version++)
   → Sets verification_status = IMPORTED

2. Admin calibrates GPS-to-canvas transform
   POST /floors/{id}/calibration
   → Validates 2+ control points with valid GPS
   → Stores in calibration_data JSON

3. Admin places indoor nodes on floor plan
   POST /navigation/nodes (with floor_id, x, y coordinates)
   → Uses FloorMap.tsx for visual placement

4. Admin creates indoor edges
   POST /navigation/edges (from_node_id, to_node_id, distance)
   → Connects waypoints with CORRIDOR/STAIRS/ELEVATOR edges

5. Admin verifies floor plan
   POST /floors/{id}/verify
   → Transitions verification_status to VERIFIED
   → Floor plan visible in public API
```

---

## 6. Risk Assessment

| Risk | Impact | Mitigation |
|---|---|---|
| No real floor plans available | Pilot cannot start | Contact MUIT admin, offer to digitize paper plans |
| GPS accuracy insufficient for calibration | Indoor→outdoor transitions fail | Use differential GPS or multiple measurement averaging |
| Floor plans too complex for SVG | Performance issues | Use PNG with calibration for large buildings |
| Indoor graph too large for pathfinding | Slow routing | Limit pilot to 1-2 buildings initially |
| Calibration transform code not built | Cannot convert coordinates | Implement affine transform in FloorPlanService |

---

## 7. Recommended Next Steps

1. **Contact MUIT administration** for architectural floor plan files (SVG/PNG)
2. **Select pilot building** (recommend Academic Block A — 3 floors, central location)
3. **Survey building entrances** with GPS (1-2 hours per building)
4. **Import first floor plan** using the implemented import pipeline
5. **Implement calibration transform** (affine matrix calculation from control points)
6. **Build admin floor plan editor** using FloorMap.tsx with click-to-place nodes
7. **Validate indoor routing** on pilot building before scaling to other buildings
