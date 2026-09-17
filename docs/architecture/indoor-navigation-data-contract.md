# Indoor Navigation Data Contract

> Phase 9 (design) + Phase 10 (implementation) — Complete contract for all indoor navigation entities, relationships, and data requirements.

---

## 1. Overview

The indoor navigation system uses a hierarchical data model: **Campus → Building → Floor → Zone → Room**, with a graph overlay of **NavigationNode** and **NavigationEdge**. This document defines the schema, relationships, constraints, and data requirements for each entity.

**Current state**: All indoor hierarchy tables (Campus, Floor, Zone) and graph tables (NavigationNode, NavigationEdge) exist in the schema but contain **zero rows**. The navigation graph has 70 outdoor-only nodes and 91 outdoor-only edges. No indoor data has been surveyed or imported.

---

## 2. Entity Hierarchy

```
Campus (0 rows)
  └── Building (10 rows, all DEMO)
        └── Floor (0 rows)
              └── Zone (0 rows)
                    └── Room (7 rows, all DEMO)
                          └── NavigationNode (70 rows, all outdoor)
                                └── NavigationEdge (91 rows, all outdoor)
```

---

## 3. Campus

**Table**: `campuses` | **Rows**: 0

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Integer PK | auto | |
| name | String(200) | NOT NULL | "Maharishi University of Information Technology" |
| code | String(50) | UNIQUE, NOT NULL | "MUIT" |
| description | Text | nullable | |
| latitude | Float | NOT NULL | Campus center GPS |
| longitude | Float | NOT NULL | Campus center GPS |
| address | String(500) | nullable | |
| is_active | Boolean | default True | |
| created_at | DateTime | server_default now() | |

**Relationships**: Has many Buildings.

**Data requirements**: One row for MUIT campus. GPS center: `26.9302879, 80.9278433` (from verified metadata).

---

## 4. Building

**Table**: `buildings` | **Rows**: 10 (all DEMO)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Integer PK | auto | |
| campus_id | FK → campuses | nullable | Links to Campus |
| name | String(200) | NOT NULL | "Academic Block A" |
| code | String(50) | UNIQUE, NOT NULL | "BLK-A" |
| description | Text | nullable | |
| latitude | Float | NOT NULL | Building centroid/entrance |
| longitude | Float | NOT NULL | |
| floors | Integer | default 1 | Number of floors |
| image_url | String(500) | nullable | Primary photo |
| is_active | Boolean | default True | |
| created_at / updated_at | DateTime | auto | |

**Relationships**: Belongs to Campus; has many Floors, Rooms, Locations, NavigationNodes, People.

**Data requirements**: Replace 10 DEMO buildings with verified GPS coordinates. Each building needs:
- Verified centroid/entrance GPS (±3m accuracy)
- Correct floor count
- Campus linkage (`campus_id`)

---

## 5. Floor

**Table**: `floors` | **Rows**: 0

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Integer PK | auto | |
| building_id | FK → buildings | NOT NULL, indexed | Parent building |
| floor_number | Integer | NOT NULL | 0=ground, 1=first, 2=second |
| floor_name | String(100) | nullable | "Ground Floor", "First Floor" |
| map_asset | String(500) | nullable | URL to SVG/JSON floor plan |
| width | Integer | default 1000 | Canvas width (pixels) |
| height | Integer | default 600 | Canvas height (pixels) |
| svg_data | Text | nullable | Inline SVG or JSON floor plan |
| description | Text | nullable | |
| is_active | Boolean | default True | |
| created_at | DateTime | server_default now() | |

**Unique constraint**: `(building_id, floor_number)` — one record per floor per building.

**Relationships**: Belongs to Building; has many Zones, NavigationNodes, Rooms.

**Data requirements**: For each building, create Floor rows matching the actual floor count. Example for a 3-floor building:
```
building_id=1, floor_number=0, floor_name="Ground Floor"
building_id=1, floor_number=1, floor_name="First Floor"
building_id=1, floor_number=2, floor_name="Second Floor"
```

**Canvas dimensions**: `width` and `height` define the coordinate space for indoor nodes (x, y). Default 1000×600 can be adjusted per floor based on floor plan aspect ratio.

---

## 6. Zone

**Table**: `zones` | **Rows**: 0

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Integer PK | auto | |
| floor_id | FK → floors | NOT NULL, indexed | Parent floor |
| name | String(200) | NOT NULL | "CSE Zone", "Lab Area" |
| zone_type | String(50) | default "GENERAL" | DEPARTMENT, LABORATORY, CORRIDOR, LOBBY |
| x | Float | nullable | Position on floor canvas |
| y | Float | nullable | |
| width | Float | nullable | Dimensions on floor canvas |
| height | Float | nullable | |
| description | Text | nullable | |

**Relationships**: Belongs to Floor; has many Rooms, NavigationNodes.

**Data requirements**: Optional grouping entity. Useful for large floors with distinct areas. Can be populated after floor plans are imported.

---

## 7. Room

**Table**: `rooms` | **Rows**: 7 (all DEMO)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Integer PK | auto | |
| building_id | FK → buildings | NOT NULL | Parent building |
| floor_id | FK → floors | nullable | Links to Floor |
| zone_id | FK → zones | nullable | Links to Zone |
| room_number | String(50) | NOT NULL | "A-101", "302" |
| name | String(200) | nullable | "DBMS Laboratory" |
| floor | Integer | default 1 | Denormalized floor number |
| room_type | Enum(RoomType) | default CLASSROOM | 23 types defined |
| description | Text | nullable | |
| capacity | Integer | nullable | |
| latitude | Float | nullable | Outdoor GPS (entrance) |
| longitude | Float | nullable | |
| x | Float | nullable | Indoor canvas position |
| y | Float | nullable | |
| width | Float | nullable | Indoor canvas dimensions |
| height | Float | nullable | |
| created_at / updated_at | DateTime | auto | |

**Unique constraint**: `(building_id, room_number)` — unique room number per building.

**Relationships**: Belongs to Building; has many NavigationNodes, Locations, People, Seats, Timetables.

**Data requirements**: Replace 7 DEMO rooms with verified data. Each room needs:
- Verified `room_number`
- `floor_id` linking to the correct Floor record
- Indoor canvas coordinates (x, y) if floor plan is available
- GPS coordinates (latitude, longitude) for outdoor entrance

**Dual coordinate system**: Rooms have both GPS (outdoor) and canvas (indoor) coordinates. GPS coordinates are used for outdoor routing and map display. Canvas coordinates are used for indoor floor plan overlay.

---

## 8. NavigationNode

**Table**: `navigation_nodes` | **Rows**: 70 (all outdoor)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Integer PK | auto | |
| building_id | FK → buildings | nullable, indexed | NULL for outdoor nodes |
| floor_id | FK → floors | nullable, indexed | NULL for outdoor nodes |
| zone_id | FK → zones | nullable | |
| room_id | FK → rooms | nullable | Links to Room entrance |
| x | Float | NOT NULL, default 0 | Indoor canvas X |
| y | Float | NOT NULL, default 0 | Indoor canvas Y |
| latitude | Float | nullable | Outdoor GPS (for entrance nodes) |
| longitude | Float | nullable | |
| node_type | Enum(NodeType) | NOT NULL, default CORRIDOR | See enum values |
| name | String(200) | nullable | Human-readable label |
| description | Text | nullable | |
| is_accessible | Boolean | default True | Wheelchair accessible |
| is_active | Boolean | default True | |
| created_at | DateTime | server_default now() | |

### NodeType Enum

| Value | Use Case |
|---|---|
| ROOM_ENTRANCE | Door/entrance to a room |
| CORRIDOR_INTERSECTION | Junction of corridors |
| STAIRS | Stairwell location |
| ELEVATOR | Elevator location |
| ENTRANCE | Building entrance/exit |
| FACILITY | Restroom, water fountain, etc. |
| CORRIDOR | Mid-corridor waypoint |
| LIFT | Alternate elevator designation |
| TOILET | Restroom |
| PARKING | Parking area node |
| OTHER | Unclassified |

**Relationships**: Belongs to Building, Floor, Room; has many NavigationEdges (out/in).

**Dual coordinate system**: Nodes support both indoor canvas (x, y) and outdoor GPS (latitude, longitude). For outdoor nodes, x/y are 0 and GPS is populated. For indoor nodes, x/y are populated and GPS may be null (except entrance nodes which have both).

**Data requirements**: Indoor nodes must be placed on floor plans. Required node types per floor:
- **ROOM_ENTRANCE**: One per room (linked via `room_id`)
- **CORRIDOR_INTERSECTION**: At corridor junctions
- **STAIRS / ELEVATOR**: At vertical transition points
- **ENTRANCE**: At building entrances (must have GPS coordinates)

---

## 9. NavigationEdge

**Table**: `navigation_edges` | **Rows**: 91 (all outdoor)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Integer PK | auto | |
| from_node_id | FK → navigation_nodes | NOT NULL, indexed | |
| to_node_id | FK → navigation_nodes | NOT NULL, indexed | |
| distance | Float | NOT NULL | Meters |
| accessible | Boolean | default True | Wheelchair accessible |
| floor_change | Boolean | default False | True for stairs/elevator edges |
| estimated_time | Float | nullable | Seconds (auto-calculated: distance / 1.4) |
| edge_type | Enum(EdgeType) | default WALKING | See enum values |
| is_active | Boolean | default True | |
| created_at | DateTime | server_default now() | |

### EdgeType Enum

| Value | Use Case |
|---|---|
| WALKING | General walking path |
| CORRIDOR | Indoor corridor |
| STAIRS | Stairwell traversal |
| ELEVATOR | Elevator traversal |
| OUTDOOR | Outdoor path between buildings |
| RAMP | Wheelchair ramp |

**Relationships**: From/to NavigationNode.

**Bidirectional**: The graph is treated as undirected. `build_graph()` in `indoor_service.py` adds reverse edges automatically.

**Auto time estimation**: If `estimated_time` is not provided, it is calculated as `distance / 1.4` (1.4 m/s walking speed).

**Data requirements**: Indoor edges connect nodes on the same floor. Required edges per floor:
- **CORRIDOR edges**: Between corridor intersections and room entrances
- **STAIRS/ELEVATOR edges**: Between floors (with `floor_change=True`)
- **Distance**: Measured in meters (walked or estimated from floor plan)

---

## 10. Cross-Entity Relationships

### Location → Indoor Entities

The `Location` model links to indoor entities via foreign keys:

| Location Field | Target Table | Purpose |
|---|---|---|
| building_id | buildings | Which building the location is in |
| floor_id | floors | Which floor (explicit FK) |
| floor | String(50) | Free-text floor label (denormalized) |
| room_id | rooms | Which room (if applicable) |

**Important**: `Location.floor` is a free-text string (e.g., "Ground Floor", "2nd Floor"), while `Floor.floor_number` is an integer. These are not directly linked — the `floor_id` FK is the authoritative link.

### Room → Floor

`Room.floor_id` links to `Floor.id`. The `Room.floor` integer is a denormalized copy that should match `Floor.floor_number`.

### NavigationNode → Location

No direct FK. Location-node matching is done by GPS coordinate proximity (rounded to 6 decimal places, ~1m precision). This is the mechanism used by `POST /navigation/graph-route`.

---

## 11. Seed Data Status

| Table | Rows | Source | Status |
|---|---|---|---|
| campuses | 0 | — | Not seeded |
| buildings | 10 | seed.py | DEMO (computed offsets) |
| floors | 0 | — | Not seeded |
| zones | 0 | — | Not seeded |
| rooms | 7 | seed.py | DEMO |
| navigation_nodes | 70 | seed.py | All outdoor |
| navigation_edges | 91 | seed.py | All outdoor |
| people | 4 | seed.py | DEMO |
| seats | 0 | — | Not seeded |
| timetables | 3 | seed.py | DEMO |
| exam_schedules | 2 | seed.py | DEMO |

**No indoor data exists.** All 70 navigation nodes have `building_id=NULL`, `floor_id=NULL`, and GPS coordinates only. The graph is fully outdoor.

---

## 12. Data Import Requirements

To enable indoor navigation, the following data must be collected and imported:

### Priority 1: Building Entrances
- GPS coordinates for every building entrance
- Creates ENTRANCE-type NavigationNodes with both GPS and canvas coordinates
- Connects outdoor graph to indoor floor plans

### Priority 2: Floor Plans
- SVG or PNG floor plan images for each floor
- Calibration points (2-3 GPS coordinates per floor plan)
- Imported into `Floor.svg_data` or `Floor.map_asset`

### Priority 3: Indoor Waypoints
- Room entrances (ROOM_ENTRANCE nodes)
- Corridor intersections (CORRIDOR_INTERSECTION nodes)
- Placed on floor plan canvas coordinates

### Priority 4: Indoor Edges
- Connections between waypoints
- Distance in meters
- Edge type (CORRIDOR, STAIRS, ELEVATOR)

### Priority 5: Vertical Transitions
- Stairwells (STAIRS nodes + edges with floor_change=True)
- Elevators (ELEVATOR nodes + edges with floor_change=True)
- Accessible flag on elevator edges

---

## 13. Constraints and Rules

1. **No fabricated indoor data**: All indoor coordinates, distances, and connections must come from real surveys or verified floor plans.
2. **GPS accuracy**: Building entrance GPS must be within ±3m of actual entrance.
3. **Canvas calibration**: Indoor canvas coordinates must be calibrated to GPS using at least 2 reference points per floor.
4. **Edge distances**: Must be measured (tape measure,步数计数) or calculated from calibrated floor plans. Never guess.
5. **Floor transitions**: Every STAIRS/ELEVATOR edge must have `floor_change=True`.
6. **Accessibility**: Elevator edges should have `accessible=True`. Stair edges should have `accessible=False`.
7. **Node activation**: Only `is_active=True` nodes are included in pathfinding.
8. **Edge activation**: Only `is_active=True` edges are included in pathfinding.

---

## 14. Phase 10b Implementation Status

### Phase 10a Implemented (Floor Plan Import Pipeline)

| Component | File | Status |
|---|---|---|
| FloorPlanStatus enum | `app/models/indoor.py` | ✅ DRAFT, IMPORTED, REVIEWED, VERIFIED, SUPERSEDED |
| Floor model Phase 10 fields | `app/models/indoor.py` | ✅ floor_plan_storage_key, floor_plan_mime, floor_plan_size_bytes, calibration_data, version, verification_status, imported_at, verified_at, verified_by |
| Alembic migration | `alembic/versions/4b77143b79ac` | ✅ SQLite-compatible |
| FloorPlanService | `app/services/floor_plan_service.py` | ✅ validate, import, calibration, storage |
| Import endpoint | `POST /floors/{id}/import-floor-plan` | ✅ Admin-only, multipart upload |
| Calibration endpoint | `POST /floors/{id}/calibration` | ✅ Admin-only, GPS-to-canvas |
| Verify endpoint | `POST /floors/{id}/verify` | ✅ Admin-only, workflow transitions |
| Graph validator extensions | `app/services/graph_validator.py` | ✅ Indoor node stats, orphan detection, cross-floor warnings |
| Frontend floorsAPI | `frontend/src/lib/api.ts` | ✅ importFloorPlan, updateCalibration, verify |
| Test suite | `tests/test_indoor_phase10.py` | ✅ 31 tests, all P10_TEST_ fixtures |

### Phase 10b Corrections (Real MUIT Data Integration)

| Component | File | Status |
|---|---|---|
| NavigationNode.x/y nullable | `app/models/indoor.py` | ✅ NULL = position not yet surveyed |
| NavigationEdge.distance nullable | `app/models/indoor.py` | ✅ NULL = logical connectivity only, no measured distance |
| Alembic migration | `alembic/versions/a1b2c3d4e5f6` | ✅ Non-destructive nullable changes |
| build_graph NULL-distance skip | `app/services/indoor_service.py` | ✅ Excludes logical-only edges from routing |
| Room waypoint validation | `app/services/graph_validator.py` | ✅ Rooms without floor/coords, duplicates, logical edges |
| Room search endpoint | `app/api/indoor.py` | ✅ GET /indoor/rooms/search?q= with coordinate status |
| Test isolation fix | `tests/conftest.py` | ✅ db.flush() instead of db.commit() |
| 33 new Phase 10b tests | `tests/test_indoor_phase10.py` | ✅ 164/164 pass total |
| Frontend lint fix | `frontend/src/lib/api.ts` | ✅ calibrationData: Record<string, unknown> |

### Not Implemented (Requires Real Data)

| Component | Reason Blocked |
|---|---|
| Real floor plan import | No floor plan files from MUIT administration |
| Building entrance GPS (indoor) | No entrance survey data (Main Gate GPS confirmed) |
| Indoor node placement | No floor plans to place nodes on |
| Indoor edge distances | No floor plans or survey data for measurements |
| Vertical transitions | No stair/elevator survey data |
| GPS-to-canvas calibration | No floor plans with known control points |
| Indoor waypoint coordinates | No indoor survey performed |

### Pilot Building Status: BLOCKED (Real Data Foundation in Place)

32 real MUIT locations integrated (outdoor only). Room numbers serve as logical waypoints without indoor coordinates. Main Gate GPS (26.930497, 80.92855) confirmed as outdoor reference. No building has real indoor survey data — floor plans, entrance GPS, and indoor waypoints remain unsurveyed.
