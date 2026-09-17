# Phase 7 — Real Data Import Readiness

## Current Data Inventory

### Phase5 Campus Metadata (32 locations)
- **Source:** `phase5_campus_metadata.json` (provided by campus administration)
- **Fields:** id, name, block, floor, latitude, longitude, connected_to
- **Status:** All imported as UNVERIFIED
- **Accuracy:** Unknown (no accuracy_meters field in source)
- **Verification:** NOT verified — requires field survey confirmation

### Demo Seed Data (~20 locations)
- **Source:** `backend/app/db/seed.py`
- **Status:** All UNVERIFIED
- **Accuracy:** None (fabricated coordinates)
- **Verification:** Demo only — MUST NOT be used in production

## Import Script: `scripts/seed_phase5.py`

The import script handles:
1. Deduplication by name (skips existing locations)
2. Coordinate validation (rejects zero/out-of-bounds)
3. Verification status set to UNVERIFIED
4. Source set to MANUAL (GPS import not yet available)
5. Admin-only execution

### Usage
```bash
cd backend
python3 scripts/seed_phase5.py
```

### Safety
- Idempotent: re-running does not create duplicates
- Validates all coordinates before insert
- Reports success/failure per record

## Production Data Requirements

| Requirement | Status | Notes |
|-------------|--------|-------|
| Valid coordinates | PASS | All 32 locations have valid lat/lng |
| Accuracy metadata | MISSING | Needs field survey (accuracy_meters) |
| Photo documentation | MISSING | Needs field photos for each location |
| Floor mapping | PARTIAL | Phase5 has floor field but most are empty |
| Operating hours | MISSING | Not in phase5 source data |
| Contact phone | MISSING | Not in phase5 source data |
| Category mapping | NEEDS MAPPING | Phase5 "block" field needs mapping to categories |

## Field Survey Requirements

Before production deployment, the following field work is needed:

1. **GPS verification** — Re-measure each location with sub-10m accuracy
2. **Photo capture** — Photograph each location entrance and key features
3. **Floor confirmation** — Verify floor numbers for multi-story buildings
4. **Operating hours** — Collect opening hours for service locations
5. **Contact information** — Collect phone numbers for key offices
6. **Category assignment** — Map "block" values to standard categories

## Import Workflow

```
phase5_campus_metadata.json
    ↓ seed_phase5.py
    ↓ (dedup + validate)
    ↓
locations table (UNVERIFIED)
    ↓ admin review
    ↓ quality audit
    ↓
VERIFIED / REVIEWED
    ↓ public map filter
    ↓
Public Map (GET /api/v1/locations/public)
```
