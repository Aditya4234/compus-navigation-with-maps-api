# Phase 12: Real MUIT Indoor Pilot & Geometric Indoor Routing

**Status: BLOCKED — No genuine MUIT indoor data exists.**

## Objective

Take ONE genuine MUIT building and make it the first end-to-end indoor navigation pilot:

```
OUTDOOR GPS → BUILDING ENTRANCE → FLOOR → CALIBRATED FLOOR PLAN →
INDOOR NODE → INDOOR GEOMETRIC GRAPH → ROOM → ROUTE
```

## Data Audit Results

### What Exists (ALL DEMO/FABRICATED)

| Data Type | Count | Status |
|-----------|-------|--------|
| Buildings | 10 | ALL DEMO — computed offsets from MUIT center |
| Floors | 32 | ALL DEMO — default 1000x600 canvas |
| Rooms | 37 | ALL DEMO — algorithmic pseudorandom x,y |
| Floor plan files | 0 | None exist |
| Entrance GPS | 0 | All use DEMO building lat/lng |
| Indoor coordinates | 0 | All fabricated |
| Calibration points | 0 | None |
| Indoor edges | ~30 | ALL DEMO — fabricated distances |
| Vertical transitions | 4 | ALL DEMO — fabricated 6m distance |
| Accessibility data | 0 | All default |

### What Does NOT Exist

- 0 field-surveyed building GPS coordinates
- 0 real floor plan files (SVG, PNG, PDF)
- 0 calibration points
- 0 real indoor waypoints (all x,y are fabricated)
- 0 real corridor/stair/elevator distances
- 0 field-surveyed entrance GPS points
- 0 real accessibility audit data
- 0 CSV/JSON/SQL import data files

### Only Real Data

1. MUIT Center GPS: `26.9302879, 80.9278433` (verified from Google Maps)
2. Main Gate GPS: `26.930497, 80.92855` (documented)
3. MUIT Address: "Sitapur Road, P.O. Maharishi Vidya Mandir, Lucknow - 226013"

## Pilot Building Selection

**BLOCKED** — No building has any genuine indoor data.

Per the Phase 12 specification:
> If no building has sufficient data: DO NOT fabricate anything. Instead: validate Phase 12 infrastructure using P12_TEST fixtures, document the production pilot as BLOCKED.

## Infrastructure Validation

All infrastructure was validated using P12_TEST fixtures:

- Floor plan import (SVG/PNG)
- Calibration workflow (create points, fit transform, GPS↔canvas)
- Affine transformation (2-point, 3-point, round-trip)
- Room positioning (with/without coordinates)
- Indoor nodes (entrance, room entrance, corridor, stairs, elevator)
- Indoor edges (geometric, vertical transitions, accessible)
- Graph validation (connectivity, calibration stats, accessibility)
- Indoor routing (same-floor, multi-floor, accessible)
- API endpoints (route, graph, search, calibration)
- Data quality (missing coordinates, calibration status, entrance status)

## Documentation

- `docs/architecture/phase12-real-indoor-pilot.md` — This document
