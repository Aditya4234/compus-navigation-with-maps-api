# Floor Plan Readiness Assessment

> Phase 9 (audit) + Phase 10b (implementation + correction) — Floor plan infrastructure, storage, rendering, and import readiness.

---

## 1. Current State

**Floor plan data**: Zero. No floor plans exist in the system.

**Schema support (Phase 10 extended)**: The `Floor` model has fields for floor plan data:

| Field | Type | Current Value | Purpose |
|---|---|---|---|
| map_asset | String(500) | NULL | URL/path to external floor plan file |
| svg_data | Text | NULL | Inline SVG or JSON floor plan data |
| width × height | Integer | 1000 × 600 | Canvas coordinate bounds |
| floor_plan_storage_key | String(500) | NULL | Server storage key (Phase 10) |
| floor_plan_mime | String(50) | NULL | MIME type (image/png, image/svg+xml) |
| floor_plan_size_bytes | Integer | NULL | File size limit enforcement |
| calibration_data | JSON | NULL | GPS-to-canvas calibration points |
| version | Integer | 0 | Import version counter |
| verification_status | Enum | DRAFT | FloorPlanStatus workflow |
| imported_at | DateTime | NULL | When floor plan was imported |
| verified_at | DateTime | NULL | When floor plan was verified |
| verified_by | Integer | NULL | Admin who verified |

**Frontend support**: Existing `FloorMap.tsx` component supports SVG data, rooms, zones, nodes, edges, and route rendering.

---

## 2. Floor Plan Storage Options

### Option A: Inline SVG (svg_data column)

**Pros**:
- Single database query to retrieve floor plan + coordinates
- No file storage dependency
- Transactional (floor plan updates with the record)

**Cons**:
- Bloated database (SVGs can be 10KB-1MB+)
- No image optimization or caching
- Difficult to version control
- SQLite TEXT column has no size limit; PostgreSQL TEXT is 1GB

**Recommendation**: Suitable for simple floor plans (< 100KB SVG). Not recommended for complex architectural drawings.

### Option B: External File (map_asset column)

**Pros**:
- Database stays lean
- Can use CDN/object storage for delivery
- Supports PNG, PDF, SVG, JSON formats
- Easy to version and replace

**Cons**:
- Requires file storage infrastructure
- Extra HTTP request to fetch floor plan
- Need to manage file lifecycle (upload, delete, version)

**Recommendation**: Preferred for production. Store in S3/Cloudflare R2 with CDN delivery.

### Option C: Hybrid (both fields)

**Pros**:
- `svg_data` for simple/inline floor plans
- `map_asset` for complex file-based plans
- Flexibility for different building sizes

**Cons**:
- Two code paths to maintain
- Need to decide which to prefer

**Recommendation**: Start with Option A (inline SVG) for MVP, migrate to Option B when production storage is available.

---

## 3. Floor Plan Rendering Pipeline

### Current: No Rendering

The frontend has no components to render indoor floor plans. The map page shows Google Maps with outdoor markers only.

### Required Rendering Pipeline

```
Floor Plan Source (SVG/PNG)
  │
  ├── Upload/Import (admin)
  │     └── Store in svg_data or map_asset
  │
  ├── Retrieve (API)
  │     └── GET /floors/{id} returns svg_data or map_asset URL
  │
  ├── Render (Frontend)
  │     ├── SVG: Parse and render as inline SVG overlay
  │     └── PNG: Render as image overlay on map canvas
  │
  └── Coordinate Transform
        ├── Canvas (x, y) → Screen pixel
        └── Screen pixel → Canvas (x, y) for click events
```

### Frontend Components Needed

| Component | Purpose | Status |
|---|---|---|
| `FloorPlanViewer` | Renders SVG/PNG floor plan | Not implemented |
| `FloorPlanOverlay` | Overlays floor plan on Google Maps | Not implemented |
| `FloorPlanEditor` | Admin tool for placing nodes on floor plan | Not implemented |
| `FloorPlanCalibrator` | GPS-to-canvas calibration tool | Not implemented |

---

## 4. Floor Plan Format Requirements

### SVG Floor Plans (Preferred for MVP)

**Structure**:
```xml
<svg viewBox="0 0 1000 600" xmlns="http://www.w3.org/2000/svg">
  <!-- Walls -->
  <rect x="100" y="50" width="800" height="500" fill="none" stroke="#333" stroke-width="2"/>
  <!-- Rooms -->
  <rect x="120" y="70" width="200" height="150" fill="#f0f0f0" stroke="#666"/>
  <text x="220" y="145" text-anchor="middle">Room 101</text>
  <!-- Corridors -->
  <path d="M 320 70 L 320 550" stroke="#999" stroke-width="40" fill="none"/>
  <!-- Doors (room entrances) -->
  <circle cx="320" cy="145" r="5" fill="green"/>
</svg>
```

**Requirements**:
- `viewBox` must match `Floor.width` × `Floor.height`
- Room labels should use `<text>` elements for accessibility
- Door/entrance markers should be distinct (circles, different color)
- Walls should be stroke-based (not filled rectangles) for clarity

### PNG Floor Plans

**Requirements**:
- Minimum resolution: 1000 × 600 pixels
- Maximum file size: 2MB
- Format: PNG with transparency preferred
- Must include calibration points (GPS coordinates mapped to pixel positions)

---

## 5. GPS-to-Canvas Calibration

Indoor floor plans use a local coordinate system (canvas x, y). To place indoor nodes on a real-world map, we need a calibration transform.

### Calibration Method

**Minimum 2 control points** per floor plan:

| Control Point | Canvas (x, y) | GPS (lat, lng) |
|---|---|---|
| Building entrance | (50, 300) | (26.9308379, 80.9282433) |
| Far corner | (950, 300) | (26.9309379, 80.9283433) |

**Transform formula** (affine):
```
lat = a1 * x + b1 * y + c1
lng = a2 * x + b2 * y + c2
```

With 2 control points, we can solve for 4 unknowns (assuming no rotation). With 3+ control points, we can solve for 6 unknowns (affine with rotation).

### Calibration Storage

Currently no calibration fields exist. Required additions to `Floor` model:

| Field | Type | Purpose |
|---|---|---|
| cal_point1_x | Float | Canvas X of calibration point 1 |
| cal_point1_y | Float | Canvas Y of calibration point 1 |
| cal_point1_lat | Float | GPS latitude of calibration point 1 |
| cal_point1_lng | Float | GPS longitude of calibration point 1 |
| cal_point2_x | Float | Canvas X of calibration point 2 |
| cal_point2_y | Float | Canvas Y of calibration point 2 |
| cal_point2_lat | Float | GPS latitude of calibration point 2 |
| cal_point2_lng | Float | GPS longitude of calibration point 2 |

**Alternative**: Store calibration as JSON in a `calibration_data` column:
```json
{
  "points": [
    {"canvas": [50, 300], "gps": [26.9308379, 80.9282433]},
    {"canvas": [950, 300], "gps": [26.9309379, 80.9283433]}
  ],
  "transform": "affine"
}
```

---

## 6. Multi-Floor Rendering

### Floor Switcher UI

Users need to switch between floors when viewing a building:

```
[Ground Floor] [1st Floor] [2nd Floor] [3rd Floor]
```

**Requirements**:
- Query `GET /floors?building_id=X` to get available floors
- Render floor plan for selected floor
- Show navigation nodes/edges for selected floor only
- Highlight stair/elevator connections to other floors

### Floor Transition Indicators

When a route crosses floors, the UI must indicate:
- Which floor the user is on
- Where the floor transition occurs (stairs/elevator)
- Which floor the user is transitioning to
- Visual indicator (arrow, icon, animation)

---

## 7. Import Workflow

### Step 1: Collect Floor Plans
- Obtain SVG/PNG floor plans from campus administration
- Or trace from architectural drawings
- Or photograph and digitize paper floor plans

### Step 2: Create Floor Records
```
POST /floors
{
  "building_id": 1,
  "floor_number": 0,
  "floor_name": "Ground Floor",
  "width": 1000,
  "height": 600,
  "svg_data": "<svg>...</svg>"
}
```

### Step 3: Calibrate Floor Plans
- Identify 2+ control points with known GPS coordinates
- Store calibration data (future: admin UI tool)

### Step 4: Place Navigation Nodes
- Add ROOM_ENTRANCE nodes at each room door
- Add CORRIDOR_INTERSECTION nodes at junctions
- Add STAIRS/ELEVATOR nodes at vertical transitions
- Use canvas coordinates (x, y) from floor plan

### Step 5: Create Navigation Edges
- Connect nodes with CORRIDOR edges
- Add STAIRS/ELEVATOR edges between floors
- Measure/estimate distances in meters

### Step 6: Validate Graph
- Run `GET /graph/validate` to check integrity
- Verify all components are connected
- Check for orphan nodes and duplicate edges

---

## 8. Readiness Checklist

| Item | Status | Notes |
|---|---|---|
| Floor model has SVG storage | ✅ | `svg_data` and `map_asset` fields exist |
| Floor model has canvas dimensions | ✅ | `width` and `height` fields exist |
| Floor model has file storage fields | ✅ | `floor_plan_storage_key`, `floor_plan_mime`, `floor_plan_size_bytes` (Phase 10) |
| Floor model has calibration storage | ✅ | `calibration_data` JSON column (Phase 10) |
| Floor model has version tracking | ✅ | `version` integer, `verification_status` enum (Phase 10) |
| Floor API CRUD exists | ✅ | `GET/POST/PUT/DELETE /floors` |
| Floor plan import endpoint | ✅ | `POST /floors/{id}/import-floor-plan` (Phase 10) |
| Calibration endpoint | ✅ | `POST /floors/{id}/calibration` (Phase 10) |
| Verification endpoint | ✅ | `POST /floors/{id}/verify` (Phase 10) |
| FloorPlanService | ✅ | Validate, import, calibration, storage (Phase 10) |
| Floor plan rendering component | ✅ | `FloorMap.tsx` supports SVG, rooms, zones, nodes, edges, route |
| Floor switcher UI | ✅ | `VerticalFloorSelector.tsx` exists |
| Graph validator indoor checks | ✅ | Indoor node stats, orphan detection, cross-floor warnings (Phase 10) |
| GPS-to-canvas calibration | ⚠️ | Schema ready (calibration_data), no transform code yet |
| Floor plan upload admin UI | ⚠️ | API ready, no admin form component yet |
| SVG parsing/validation | ⚠️ | MIME sniffing exists, no SVG content validation |
| Floor plan file storage | ⚠️ | Local filesystem only (dev), no S3/R2 integration |

**Overall readiness (Phase 10b corrected)**: Schema, API, service, and frontend viewer are ready. Room numbers serve as logical waypoints (indoor coordinates remain NULL until surveyed). Main Gate GPS confirmed (26.930497, 80.92855). Test isolation fixed (164/164 pass). Lint baseline restored (198). What remains: calibration transform code, admin upload UI, production storage, real floor plan files, entrance GPS for indoor buildings, and indoor survey data.

---

## 9. Recommendations

1. **MVP approach**: Use inline SVG (`svg_data`) for simple floor plans. Start with 1-2 buildings.
2. **Calibration**: Add calibration transform code (affine matrix calculation) using the existing `calibration_data` JSON field.
3. **Rendering**: FloorMap.tsx already supports SVG rendering; enhance with node/edge placement UI.
4. **Storage**: For production, migrate to file-based storage (`floor_plan_storage_key`) with CDN/S3.
5. **Admin tool**: Build a visual floor plan editor using FloorMap.tsx with click-to-place nodes.
6. **Testing**: Validate with real floor plans from at least one MUIT building before scaling.
