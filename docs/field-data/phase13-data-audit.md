# Phase 13 Data Audit Report

**Date: September 2026**
**Auditor: Automated + Manual Review**

---

## 1. Real MUIT Data

| Category | Count | Status |
|---|---|---|
| Outdoor locations with real GPS | 0 | All 19 locations are DEMO (fabricated coordinates) |
| Buildings with real geometry | 0 | 10 buildings exist with DEMO coordinates |
| Floors with real floor plans | 0 | 32 floors exist, all without floor plans |
| Rooms with real indoor coordinates | 0 | 7 rooms exist, all without indoor coordinates |
| Indoor navigation nodes | 0 | 18 nodes exist, all DEMO |
| Indoor navigation edges | 0 | 34 edges exist, all DEMO distances |
| Calibration points | 0 | No calibration points in database |
| Vertical transitions surveyed | 0 | No stairs/elevators recorded |
| Accessibility data surveyed | 0 | No accessibility features recorded |

**Total real MUIT indoor data: 0 records**

---

## 2. Demo Data

| Table | Count | Classification |
|---|---|---|
| locations | 19 | DEMO — fabricated coordinates from MUIT center |
| buildings | 10 | DEMO — real names, fabricated geometry |
| rooms | 7 | DEMO — fabricated |
| departments | 8 | DEMO — real names, unverified building links |
| schools | 8 | DEMO — real taxonomy |
| navigation_nodes | 18 | DEMO — fabricated positions |
| navigation_edges | 34 | DEMO — fabricated distances |
| floors | 32 | DEMO — auto-generated, no floor plans |
| zones | 4 | DEMO |
| campuses | 1 | DEMO identity, DEMO coordinates |
| users | 3 | DEMO — test accounts |
| timetables | 3 | DEMO |
| exam_schedules | 2 | DEMO |

**Total demo data: ~110 records**

---

## 3. Test Data

| Marker | Usage | In Production DB |
|---|---|---|
| P10_TEST_ | Phase 10 test fixtures | NO — db.flush(), rolled back |
| P11_TEST_ | Phase 11 test fixtures | NO — db.flush(), rolled back |
| P12_TEST_ | Phase 12 test fixtures | NO — db.flush(), rolled back |
| P13_TEST_ | Phase 13 test fixtures | NO — db.flush(), rolled back |
| SYNTHETIC_ | Synthetic test data | NO — db.flush(), rolled back |

**No test data contamination in production database.**

---

## 4. Seed Scripts

| Script | Status | Data Added |
|---|---|---|
| `seed.py` | RUN on current DB | 19 locations, 10 buildings, 7 rooms, 18 nodes, 34 edges |
| `seed_phase5.py` | NOT RUN | Would add 32 REAL_MUIT_UNVERIFIED locations |
| `fix_graph.py` | NOT RUN | Would add ~52 nodes, ~30 bridge edges |
| `fill_university.py` | NOT RUN | Would add ~44 rooms, 4 canteens, 15 faculty |

**Note:** The documentation claims 52 locations and 70 nodes, but the actual database contains only 19 locations and 18 nodes because `seed_phase5.py` and `fix_graph.py` have not been run on the current database.

---

## 5. Provenance Breakdown

| Provenance | Count | Source |
|---|---|---|
| DEMO | ~110 | seed.py — all current DB records |
| REAL_MUIT_UNVERIFIED | 0 | seed_phase5.py — NOT in current DB |
| REAL_MUIT_VERIFIED | 0 | None |
| FIELD_CAPTURED | 0 | None |
| P13_TEST | 0 | Test fixtures only (not committed) |

---

## 6. Fabrication Audit

### Searched for:
- Hardcoded indoor x/y coordinates in seed data: **FOUND** — All 18 nodes have fabricated x/y (e.g., x=50, y=100) from seed.py. These are DEMO, clearly labeled.
- Invented GPS coordinates: **FOUND** — All 19 locations have GPS computed as `MUIT_CENTER + offset`. These are DEMO, clearly labeled.
- Generated floor plans: **NONE** — No floor plans exist in the database or repository.
- Artificial calibration points: **NONE** — Zero calibration points in database.
- Fake stairs/elevators: **NONE** — No vertical transitions recorded.
- Fake accessibility data: **NONE** — No accessibility features recorded.

### Assessment:
All physical data in the database is clearly classified as DEMO. No DEMO data has been presented as REAL_MUIT. No test data has been committed to the production database.

---

## 7. Data Gaps Summary

| Data Type | Required for Indoor Routing | Current Status |
|---|---|---|
| Building entrance GPS | YES | 0 real entrances (3 DEMO nodes with GPS) |
| Floor plan images | YES | 0 floor plans |
| Calibration points | YES | 0 calibration points |
| Indoor waypoints | YES | 0 real waypoints (18 DEMO) |
| Indoor edges with distances | YES | 0 real edges (34 DEMO) |
| Room indoor coordinates | RECOMMENDED | 0 rooms with indoor coords |
| Vertical transitions | FOR MULTI-FLOOR | 0 transitions |
| Accessibility data | FOR ACCESSIBLE ROUTING | 0 features |

---

*Audit completed: Phase 13, September 2026*
*Status: BLOCKED — NO REAL MUIT INDOOR DATA*
