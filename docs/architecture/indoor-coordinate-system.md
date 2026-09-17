# Indoor Coordinate System

> Phase 9 — Contract for dual coordinate systems (GPS and canvas) and their transformation.

---

## 1. Overview

The navigation system uses two coordinate systems:

| System | Used For | Range | Precision |
|---|---|---|---|
| **GPS (WGS84)** | Outdoor nodes, building entrances, map display | Lat: -90 to 90, Lng: -180 to 180 | 6 decimal places (~1m) |
| **Canvas (pixel)** | Indoor nodes on floor plans | x: 0 to Floor.width, y: 0 to Floor.height | Float (sub-pixel) |

---

## 2. GPS Coordinates

### Usage
- **Outdoor NavigationNode**: `latitude` and `longitude` fields
- **Building**: `latitude` and `longitude` (centroid or entrance)
- **Location**: `latitude` and `longitude` (primary map position)
- **Room**: `latitude` and `longitude` (outdoor entrance, nullable)
- **NavigationEdge (outdoor)**: Distance calculated via Haversine formula

### Constraints
- Latitude: -90 to 90 (CHECK constraint on Location table)
- Longitude: -180 to 180 (CHECK constraint on Location table)
- Precision: 6 decimal places (~0.11m at equator)
- Accuracy: ±3m for handheld GPS, ±10m for phone GPS

### Validation Rules
1. Location records have CHECK constraints enforcing valid ranges
2. NavigationNode has no DB-level CHECK (validated in application code)
3. Graph validator checks invalid coordinates (`graph_validator.py:127-131`)

---

## 3. Canvas Coordinates

### Usage
- **Indoor NavigationNode**: `x` and `y` fields (position on floor plan)
- **Zone**: `x`, `y`, `width`, `height` (bounding box on floor plan)
- **Room**: `x`, `y`, `width`, `height` (room outline on floor plan)
- **Floor**: `width` and `height` (canvas dimensions)

### Canvas Space
```
(0,0) ──────────────────── (width, 0)
  │                           │
  │      Floor Plan Canvas    │
  │                           │
(0,height) ─────────────── (width, height)
```

- Origin (0,0) is top-left corner
- X increases to the right
- Y increases downward
- Default canvas: 1000 × 600 pixels
- Customizable per floor via `Floor.width` and `Floor.height`

### Coordinate Values
- `x`: Float, range [0, Floor.width]
- `y`: Float, range [0, Floor.height]
- Precision: Float (sub-pixel accuracy)
- No DB-level CHECK constraints (validated in application code)

---

## 4. Dual Coordinate Entries

Nodes can have both coordinate systems populated:

| Node Type | GPS (lat, lng) | Canvas (x, y) | Use Case |
|---|---|---|---|
| Outdoor (current) | ✅ Populated | ❌ (0, 0) | All 70 existing nodes |
| Indoor (future) | ❌ Null | ✅ Placed on floor plan | Room entrances, corridors |
| Entrance (future) | ✅ Populated | ✅ Placed on floor plan | Building entrances (bridges both worlds) |
| Stairs/Elevator (future) | ❌ Null | ✅ Placed on floor plan | Vertical transitions |

### Entrance Nodes — The Bridge

Building entrance nodes are the critical link between outdoor and indoor navigation. They must have:
- **GPS coordinates**: For outdoor graph connection
- **Canvas coordinates**: For indoor floor plan placement
- **`building_id`**: Which building this entrance belongs to
- **`floor_id`**: The floor this entrance leads to (typically ground floor)
- **`node_type`**: ENTRANCE

Example:
```json
{
  "building_id": 1,
  "floor_id": 1,
  "node_type": "ENTRANCE",
  "name": "Block A Main Entrance",
  "latitude": 26.9308379,
  "longitude": 80.9282433,
  "x": 50,
  "y": 300
}
```

---

## 5. Coordinate Transformation

### GPS → Canvas (Indoor Node Placement)

To place an indoor node at a known GPS location on a floor plan:

1. **Identify control points** (minimum 2):
   - Point A: Canvas (x₁, y₁) ↔ GPS (lat₁, lng₁)
   - Point B: Canvas (x₂, y₂) ↔ GPS (lat₂, lng₂)

2. **Compute affine transform**:
   ```
   x = a * (lng - lng₁) + b * (lat - lat₁) + x₁
   y = c * (lng - lng₁) + d * (lat - lat₁) + y₁
   ```

3. **Apply to target GPS**:
   - Input: GPS (lat, lng) of the indoor point
   - Output: Canvas (x, y) on the floor plan

### Canvas → GPS (Node Location Display)

To display an indoor node's GPS position on an outdoor map:

1. **Use the inverse transform** of the above
2. **Output**: GPS coordinates for map marker placement

### Limitations
- Transform assumes the floor plan is a flat, undistorted projection
- Real floor plans may have perspective distortion (especially photographs)
- Accuracy degrades far from control points
- Minimum 2 control points required; 3+ recommended for rotation correction

---

## 6. Distance Calculation

### Outdoor Distance (GPS → GPS)
- **Formula**: Haversine (`indoor_service.py:235-241`)
- **Unit**: Meters
- **Precision**: ±0.5% (Earth curvature approximation)
- **Used by**: Outdoor NavigationEdge distance, building-to-building routing

### Indoor Distance (Canvas → Canvas)
- **Formula**: Euclidean (`indoor_service.py:10-24`)
- **Unit**: Canvas units (must be calibrated to meters)
- **Precision**: Depends on calibration accuracy
- **Used by**: Indoor NavigationEdge distance, intra-floor routing

### Canvas-to-Meters Calibration
The canvas coordinate system is in pixels, not meters. To convert:
```
meters = canvas_units * (real_world_meters / canvas_dimensions)
```

Example: If a floor plan canvas is 1000px wide and the real floor is 50m wide:
```
1 canvas unit = 50m / 1000px = 0.05 m/px
```

This calibration factor must be stored or computed from control points.

---

## 7. Floor Transition Coordinates

### Stairs/Elevator Vertical Distance

When a route crosses floors via stairs or elevator:

1. **Horizontal distance**: Canvas distance on the origin floor
2. **Vertical distance**: Floor-to-floor height (estimated 3-4m per floor)
3. **Total edge distance**: sqrt(horizontal² + vertical²)

**Current implementation**: Uses a flat 15m penalty per floor change (`indoor_service.py:14-23`). This is a rough estimate; real distances depend on:
- Floor-to-floor height (typically 3-5m for commercial buildings)
- Stairwell length (typically 10-20m horizontal)
- Elevator shaft location relative to entrance

### Recommended Improvement

Store per-building floor height:
```json
{
  "building_id": 1,
  "floor_height_meters": 3.5
}
```

Then calculate vertical distance as:
```
vertical_distance = abs(floor_number_diff) * floor_height_meters
```

---

## 8. Existing Code References

| File | Lines | Purpose |
|---|---|---|
| `indoor.py` (model) | 82-83 | NavigationNode x, y fields |
| `indoor.py` (model) | 85-86 | NavigationNode latitude, longitude fields |
| `indoor.py` (model) | 28-29 | Floor width, height fields |
| `indoor.py` (model) | 47-50 | Zone x, y, width, height fields |
| `room.py` (model) | 53-59 | Room latitude, longitude, x, y, width, height |
| `indoor_service.py` | 10-24 | Euclidean distance with floor penalty |
| `indoor_service.py` | 126-129 | Path coordinates from GPS fields |
| `indoor_service.py` | 235-241 | Haversine distance for outdoor |
| `graph_validator.py` | 127-131 | GPS coordinate validation |

---

## 9. Known Issues

1. **No calibration system**: No code exists to transform between GPS and canvas coordinates.
2. **No floor height data**: The 15m-per-floor estimate is hardcoded, not configurable.
3. **Canvas units ambiguous**: No documentation that canvas units should be pixels vs. meters.
4. **No coordinate validation for canvas**: Indoor x/y values have no range checks.
5. **GPS null for indoor nodes**: Indoor nodes have GPS=null, making them invisible on outdoor maps.

---

## 10. Recommendations

1. **Add calibration fields** to `Floor` model (see floor-plan-readiness.md).
2. **Store floor height** per building for accurate vertical distance calculation.
3. **Validate canvas coordinates** in application code (x ∈ [0, width], y ∈ [0, height]).
4. **Require GPS on entrance nodes**: ENTRANCE-type nodes must have latitude/longitude.
5. **Build calibration tool**: Admin UI to set control points and compute transform.
6. **Document canvas units**: Specify that canvas coordinates are in pixels (not meters).
