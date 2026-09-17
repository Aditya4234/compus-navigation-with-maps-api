# Geolocation Data Strategy — CampusNav AI

> Phase 0 — Plan for collecting, storing, and using real campus GPS data.

---

## Principles

1. **No fake data** — Every GPS coordinate must come from real campus observation
2. **Verified sources** — Coordinates must be verified by on-site measurement or official campus maps
3. **Structured storage** — GPS data is stored as geospatial database columns, not just text
4. **Separation of concerns** — Geospatial queries stay in the database; RAG handles semantic questions

---

## Data Collection Pipeline

```
Physical Campus Walk-through
        │
        ▼
GPS Device (phone / dedicated GPS)
        │
        ▼
Raw GPS Coordinates (lat, lng, accuracy)
        │
        ▼
Location Identification
  - Building name
  - Entrance location
  - Room number (if indoor)
  - Feature type (lab, office, canteen, etc.)
        │
        ▼
Photo Documentation
  - Building exterior
  - Entrance / gate
  - Signage
  - Indoor corridors (optional)
        │
        ▼
Metadata Capture
  - Timestamp
  - Device info
  - GPS accuracy
  - Weather conditions (optional)
  - Observer notes
        │
        ▼
Verification
  - Cross-reference with official campus map
  - Compare with Google Maps satellite view
  - Admin review and approval
        │
        ▼
Database Insertion
  - Building: lat, lng, footprint (future)
  - Location: lat, lng, category
  - NavigationNode: lat, lng (entrance nodes)
  - Floor: canvas mapping from GPS to indoor coordinates
        │
        ▼
Map Rendering
  - Google Maps markers
  - Indoor floor plans (canvas coordinates)
  - Navigation graph overlay
```

---

## GPS Coordinate Requirements

### Buildings

| Data | Source | Accuracy Required |
|---|---|---|
| Building centroid | GPS measurement at building center | ±5m |
| Building entrance | GPS measurement at main entrance | ±3m |
| Building footprint | Satellite imagery tracing (future) | ±2m |

### Outdoor Locations

| Data | Source | Accuracy Required |
|---|---|---|
| Gate locations | GPS at gate | ±3m |
| Parking areas | GPS at center of parking zone | ±10m |
| Canteen/food | GPS at entrance | ±5m |
| Sports ground | GPS at center | ±10m |
| Medical centre | GPS at entrance | ±5m |

### Indoor (Future)

| Data | Source | Accuracy Required |
|---|---|---|
| Room entrance | GPS at door (outdoor) + indoor offset | ±3m outdoor |
| Indoor coordinates | Floor plan canvas mapping | Relative to floor plan |

---

## Storage Strategy

### Phase 2 (implemented)

- GPS stored as `Float` lat/lng columns on `locations` (plus `Building`, `NavigationNode` entrance points as before).
- New provenance columns on `locations`: `accuracy_meters` (nullable), `altitude` (nullable),
  `source` enum, `captured_at`, `verification_status` enum (indexed), `verified_at`, `verified_by`,
  `floor_id` FK. Existing demo rows were backfilled to `source=MANUAL`, `verification_status=UNVERIFIED`.
- Range validation in three layers: Pydantic schemas, API checks, and PostgreSQL CHECK constraints
  (SQLite cannot ADD CHECK via ALTER TABLE, so SQLite relies on the first two layers).
- Nearest-location search via a shared `location_service.find_nearest_locations()` (Haversine meters,
  validated inputs, configurable radius/limit). No PostGIS: at campus scale a relational scan is
  correct and portable; PostGIS (`ST_DWithin`/`ST_Distance`) remains the documented upgrade path.
- Google Maps is basemap/routing/reference only — our tables hold only our own observations
  (see `docs/field-data/location-data-contract.md` §4).

### Legacy (Phase 0)

- GPS stored as `Float` columns in SQLAlchemy models
- Haversine distance calculated in Python
- No spatial indexing

### Target (Phase 1+)

- Enable PostGIS extension in PostgreSQL
- Use `Geography` or `Geometry` columns for GPS data
- Create spatial indexes for efficient queries
- Use PostGIS functions:
  - `ST_Distance` — distance between points
  - `ST_DWithin` — proximity queries
  - `ST_Contains` — point-in-polygon
  - `ST_MakeLine` — path rendering

### Migration Path

```sql
-- Future: Add PostGIS columns
ALTER TABLE buildings ADD COLUMN geom geography(POINT, 4326);
ALTER TABLE locations ADD COLUMN geom geography(POINT, 4326);
ALTER TABLE navigation_nodes ADD COLUMN geom geography(POINT, 4326);

-- Populate from existing lat/lng
UPDATE buildings SET geom = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography;

-- Spatial index
CREATE INDEX idx_buildings_geom ON buildings USING GIST (geom);
CREATE INDEX idx_locations_geom ON locations USING GIST (geom);
```

---

## Coordinate Reference System

- **WGS 84 (EPSG:4326)** — Standard GPS coordinate system
- All coordinates stored as latitude/longitude in decimal degrees
- PostGIS uses `geography(POINT, 4326)` for accurate meter-based calculations

---

## MUIT Campus Reference

- **Verified center**: `26.9302879, 80.9278433` (Sitapur Road, Lucknow 226013)
- **Source**: Google Maps / latlong.net verification
- **Note**: All current seed data uses offsets from this center and must be replaced with real measurements

---

## RAG vs Geospatial — Separation

| Query Type | Handled By | Example |
|---|---|---|
| "Where is the library?" | Geospatial DB | Returns GPS coordinates + map marker |
| "How far is the canteen?" | Geospatial DB | Returns distance in meters |
| "What is near me?" | Geospatial DB | Returns locations within radius |
| "Show route to Block A" | Geospatial DB + Navigation graph | Returns polyline + steps |
| "What departments are in this building?" | RAG / Structured DB | Returns semantic answer |
| "What services are available here?" | RAG / Structured DB | Returns description |
| "Tell me about this building" | RAG | Returns knowledge retrieval |

**Rule**: Geospatial data (where things are) stays in PostGIS. Semantic knowledge (what things are, what they contain) goes to RAG.

---

## Data Verification Checklist

Before any location goes into production:

- [ ] GPS coordinates measured on-site
- [ ] Building name verified against university records
- [ ] Entrance location confirmed
- [ ] Photo taken and uploaded
- [ ] Coordinates cross-checked with satellite view
- [ ] Admin approval recorded
- [ ] Category assigned correctly
- [ ] Opening hours verified (if applicable)
- [ ] Contact information confirmed (if applicable)
