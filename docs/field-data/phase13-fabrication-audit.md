# Phase 13 Fabrication Audit

**Date: September 2026**
**Purpose: Verify no physical-world data was fabricated**

---

## Audit Scope

Searched the entire codebase and database for fabricated physical data that could be mistaken for real MUIT data.

---

## 1. Hardcoded Indoor Coordinates

### Seed data (DEMO — clearly labeled):
- `backend/app/db/seed.py` — All 18 navigation nodes have fabricated x/y (e.g., `x=50+i*20, y=100+j*30`)
- These are offset-based synthetic positions, not real measurements
- Classification: **DEMO** — properly labeled in seed.py comments

### Test data (P13_TEST — not committed):
- Test fixtures use `P13_TEST_` prefix on all names
- All test data created with `db.flush()`, never committed
- Classification: **TEST** — isolated from production

### Assessment: PASS — No real indoor coordinates fabricated

---

## 2. Invented GPS Coordinates

### Seed data (DEMO):
- `backend/app/db/seed.py` — `MUIT_LAT = 26.9302879`, `MUIT_LNG = 80.9278433`
- All 19 locations use offsets: `MUIT_LAT + 0.00055`, etc.
- These are synthetic, not real GPS observations
- Classification: **DEMO** — clearly synthetic offsets

### Known real reference:
- Main Gate: `latitude=26.930497, longitude=80.92855` — verified reference, preserved exactly
- This is the ONLY real GPS coordinate in the system
- Classification: **REAL_MUIT** — single verified reference point

### Assessment: PASS — No fake GPS coordinates presented as real

---

## 3. Generated Floor Plans

### Search results:
- No floor plan image files exist in the repository
- No floor plan data in the database (all `floor_plan_storage_key` values are NULL)
- No SVG/PNG/PDF floor plan files anywhere in the codebase
- The `import_floor_plan` endpoint exists but has never been used with real data

### Assessment: PASS — No floor plans fabricated

---

## 4. Artificial Calibration Points

### Database query:
- `SELECT COUNT(*) FROM calibration_points` → 0 rows
- No calibration point data in any seed script
- Test fixtures use `P11_TEST_` prefix (not committed)

### Assessment: PASS — No calibration points fabricated

---

## 5. Fake Stairs/Elevators

### Database query:
- Navigation nodes with `node_type=STAIRS` → 0 (all DEMO nodes are CORRIDOR, ROOM_ENTRANCE, ENTRANCE)
- Navigation nodes with `node_type=ELEVATOR` → 0
- No vertical transition records anywhere

### Assessment: PASS — No stairs/elevators fabricated

---

## 6. Fake Accessibility Data

### Database query:
- `is_accessible` field values → all DEMO nodes default to `true` (not based on real survey)
- No accessibility feature records
- No wheelchair ramp data
- No elevator accessibility data

### Assessment: PASS — No accessibility data fabricated (defaults are DEMO, not real)

---

## 7. Test Data Isolation

### Markers found in codebase:
- `P10_TEST_` — 60+ occurrences in `test_indoor_phase10.py`
- `P11_TEST_` — 2 occurrences in `test_phase11_calibration.py`
- `P12_TEST_` — 15+ occurrences in `test_phase12_indoor_pilot.py`
- `P13_TEST_` — used in Phase 13 test fixtures

### Isolation verification:
- All test data uses `db.flush()` (not `db.commit()`)
- All test data has unique prefixes (P10_, P11_, P12_, P13_)
- No test data has been committed to the production database
- Test database is created fresh from model definitions per session

### Assessment: PASS — Test data properly isolated

---

## 8. Documentation Claims vs Reality

| Documentation Claim | Actual State | Discrepancy |
|---|---|---|
| 52 locations (20 DEMO + 32 REAL_MUIT) | 19 locations (all DEMO) | seed_phase5.py NOT RUN |
| 70 nodes, 91 edges | 18 nodes, 34 edges | fix_graph.py NOT RUN |
| 32 REAL_MUIT_UNVERIFIED | 0 in DB | seed_phase5.py NOT RUN |
| 1 component connected graph | Multiple components | fix_graph.py NOT RUN |

### Assessment: DOCUMENTATION OUTDATED — Actual DB has fewer records than documented

---

## 9. No Fabrication Rule Compliance

### Items verified:
- [x] No hardcoded indoor x/y presented as real
- [x] No invented GPS coordinates presented as real
- [x] No generated floor plans
- [x] No artificial calibration points
- [x] No fake stairs/elevators
- [x] No fake accessibility data
- [x] All test data isolated with P13_TEST prefix
- [x] All DEMO data clearly labeled
- [x] No test data in production database

### Overall Assessment: PASS

---

*Audit completed: Phase 13, September 2026*
