# Production Data Policy

## Data Provenance Classification

All location records in the system are classified into provenance categories:

### REAL_MUIT_VERIFIED
- GPS-collected data with accuracy < 25m
- Reviewed and verified by an admin
- Used for public map display and routing
- **Currently: 0 records** (no field survey completed)

### REAL_MUIT_UNVERIFIED
- GPS-collected data from phase5 campus metadata import
- Coordinates are approximate (sourced from campus documentation)
- Not yet verified through field survey
- **Currently: 32 records** (from `phase5_campus_metadata.json`)
- Used for: internal testing, graph building, admin review
- NOT shown on public map

### DEMO
- Approximate coordinates from original `seed.py` demo data
- Created during early development for API testing
- Not representative of real campus locations
- **Currently: ~20 records**
- Used for: unit tests, integration tests
- MUST NOT be imported into production

### TEST
- Synthetic data created by test fixtures
- Unique-prefixed names (e.g., "R6 Test Location A", "P7 Verified Test Location")
- Committed to test DB only; never exported

## Public Map Filtering Rules

The `GET /api/v1/locations/public` endpoint applies these filters:

```python
# Only these statuses are shown publicly
ALLOWED_STATUSES = {VerificationStatus.VERIFIED, VerificationStatus.REVIEWED}

# Public endpoint query
locations = db.query(Location).filter(
    Location.is_active == True,
    Location.verification_status.in_(ALLOWED_STATUSES)
).all()
```

**Result:** Public map currently shows **0 locations** — no locations have been verified or reviewed yet. This is correct and safe behavior.

## Admin Quality Dashboard

The `GET /api/v1/admin/quality-dashboard` endpoint (admin-only) provides:

- Total location count by verification status
- Coordinate quality metrics (zero coordinates, out-of-bounds)
- Accuracy distribution
- Duplicate detection results (name and spatial)
- Graph node mapping status
- Unmapped locations count

## Data Import Workflow

1. **Raw data ingestion** → All records created as UNVERIFIED
2. **Automated quality check** → `run_data_quality_audit()` flags issues
3. **Admin review** → Admin inspects, fixes, or rejects records
4. **Verification** → Admin sets status to VERIFIED or REVIEWED
5. **Public visibility** → Only VERIFIED/REVIEWED records appear on public map

## Production Readiness Checklist

| Item | Status | Notes |
|------|--------|-------|
| Zero coordinates removed | PASS | All 32 phase5 locations have valid coords |
| Accuracy metadata | MISSING | Phase5 data lacks accuracy_meters — needs field survey |
| Verification workflow | PASS | Admin can verify/unverify, public filters correctly |
| Graph validation | PASS | 70 nodes, 91 edges, 1 component |
| Photo audit | N/A | No photos in phase5 data |
| Duplicate review | PASS | No name/spatial duplicates in phase5 data |
| Import script | PASS | `scripts/seed_phase5.py` handles deduplication |
| Security | PASS | Admin-only endpoints protected, no secrets exposed |
