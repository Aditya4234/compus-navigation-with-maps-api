# Indoor Survey Data Collection Guide

**Phase 13 — MUIT Campus Navigation**
**Status: BLOCKED — WAITING FOR REAL MUIT FIELD DATA**

---

## Purpose

This document defines the exact physical data that must be collected in the field to enable production indoor navigation for MUIT campus buildings. Every piece of data listed here is required before geometric indoor routing can function for a building.

**Critical rule: Do not fabricate any data listed here. If a value is unknown, record it as NULL. If a measurement has not been taken, say "NOT SURVEYED."**

---

## 1. Building-Level Data

For each building to be included in indoor navigation:

| Field | Description | Example | Required |
|---|---|---|---|
| `building_name` | Official building name | "Block A" | YES |
| `building_code` | Short identifier | "BLK_A" | YES |
| `address` | Street address or campus description | "MUIT Campus, Lucknow" | NO |
| `description` | Brief description of building purpose | "Computer Science & Engineering" | NO |
| `number_of_floors` | Total floor count (ground + upper) | 3 | YES |
| `floor_names` | Human-readable name per floor | ["Ground Floor", "First Floor", "Second Floor"] | YES |
| `entrance_count` | Number of accessible entrances | 2 | YES |

### What NOT to record at building level:
- Indoor x/y coordinates (these belong to nodes, not buildings)
- Floor plan images (these belong to floors)
- Room details (these belong to rooms)

---

## 2. Building Entrance GPS

For each entrance to each building:

| Field | Description | Example | Required |
|---|---|---|---|
| `building_name` | Which building | "Block A" | YES |
| `entrance_name` | Descriptive name | "Main Entrance" or "Canteen Side Entrance" | YES |
| `latitude` | WGS84 GPS latitude | 26.9308379 | YES |
| `longitude` | WGS84 GPS longitude | 80.9281933 | YES |
| `accuracy_meters` | GPS accuracy at time of capture | 3.5 | YES |
| `capture_date` | When the GPS was recorded | 2026-09-17 | YES |
| `capture_method` | How GPS was obtained | "Phone GPS" or "DGPS Receiver" | YES |
| `description` | Physical context | "North-facing entrance from parking lot" | NO |
| `is_main_entrance` | Whether this is the primary entrance | true | YES |
| `accessible` | Whether wheelchair users can enter | true | YES |

### Measurement procedure:
1. Stand at the exact entrance threshold (doorway, gate, or opening)
2. Wait 30 seconds for GPS to stabilize
3. Record 3 readings 30 seconds apart
4. Use the average of the 3 readings
5. Record the worst-case accuracy from the 3 readings
6. Take a photo of the entrance for reference

### Known real reference:
```
Main Gate: latitude=26.930497, longitude=80.92855
```
This value is verified and must be preserved exactly.

---

## 3. Floor Data

For each floor in each building:

| Field | Description | Example | Required |
|---|---|---|---|
| `building_name` | Which building | "Block A" | YES |
| `floor_number` | Numeric floor (0=ground, 1=first, etc.) | 1 | YES |
| `floor_name` | Human-readable name | "First Floor" | YES |
| `floor_plan_file` | Actual floor plan image/SVG | floor_plan.png | YES |
| `floor_plan_format` | File format | "image/png" | YES |
| `floor_plan_source` | Where the floor plan came from | "MUIT Administration" | YES |
| `floor_plan_date` | When the floor plan was obtained | 2026-09-01 | YES |
| `width_meters` | Physical floor width (if known) | 45.0 | NO |
| `height_meters` | Physical floor height/depth (if known) | 30.0 | NO |

### Floor plan requirements:
- Must be a to-scale architectural floor plan if available
- Must show room outlines, corridors, stairs, elevators
- SVG or high-resolution PNG preferred
- Must be associated with the correct building and floor number
- Original file must be preserved (do not redraw or modify)
- If no floor plan exists, record: `floor_plan_file = NONE`

---

## 4. Room Data

For each room in each building:

| Field | Description | Example | Required |
|---|---|---|---|
| `building_name` | Which building | "Block A" | YES |
| `floor_number` | Which floor | 1 | YES |
| `room_number` | Official room number | "A101" | YES |
| `room_name` | Room name/description | "Computer Lab 1" | NO |
| `room_type` | Type of room | "CLASSROOM" | YES |
| `room_function` | What the room is used for | "Programming classes" | NO |
| `capacity` | Room capacity (if known) | 40 | NO |
| `indoor_x` | Canvas x coordinate on floor plan | NULL | IF SURVEYED |
| `indoor_y` | Canvas y coordinate on floor plan | NULL | IF SURVEYED |
| `entrance_node_id` | Navigation node at room entrance | NULL | IF SURVEYED |

### Room types:
- `CLASSROOM` — Lecture/tutorial room
- `LABORATORY` — Computer/science lab
- `OFFICE` — Faculty/staff office
- `SEMINAR_HALL` — Seminar/conference room
- `EXAMINATION_HALL` — Exam venue
- `TOILET` — Restroom
- `STORAGE` — Storage room
- `OTHER` — Anything else

### What NOT to record:
- Do NOT assign indoor x/y coordinates unless you have measured them on the floor plan
- Do NOT guess room positions based on room numbering sequence
- If indoor coordinates are not measured: `indoor_x = NULL, indoor_y = NULL`

---

## 5. Indoor Navigation Waypoints

Waypoints are the nodes of the indoor navigation graph. They represent positions where a person makes a navigation decision.

For each waypoint:

| Field | Description | Example | Required |
|---|---|---|---|
| `building_name` | Which building | "Block A" | YES |
| `floor_number` | Which floor | 1 | YES |
| `node_name` | Descriptive name | "A Corridor Junction" | YES |
| `node_type` | Type of waypoint | "CORRIDOR_INTERSECTION" | YES |
| `indoor_x` | Canvas x coordinate on floor plan | 150.5 | IF SURVEYED |
| `indoor_y` | Canvas y coordinate on floor plan | 200.0 | IF SURVEYED |
| `latitude` | GPS (only for ENTRANCE nodes) | 26.9308379 | ENTRANCE ONLY |
| `longitude` | GPS (only for ENTRANCE nodes) | 80.9281933 | ENTRANCE ONLY |
| `is_accessible` | Wheelchair accessible | true | YES |
| `room_id` | Linked room (for ROOM_ENTRANCE) | 5 | IF APPLICABLE |
| `description` | Physical description | "Junction of main corridor and lab wing" | NO |

### Node types:
- `ROOM_ENTRANCE` — Entrance to a specific room
- `CORRIDOR_INTERSECTION` — Junction of two or more corridors
- `CORRIDOR` — Point along a corridor (bend, midpoint)
- `STAIRS` — Staircase entrance
- `ELEVATOR` — Elevator entrance
- `RAMP` — Ramp entrance
- `ENTRANCE` — Building entrance (outdoor GPS required)
- `TOILET` — Restroom entrance
- `FACILITY` — Other facility (water cooler, notice board, etc.)
- `PARKING` — Parking area entrance
- `OTHER` — Anything else

### Placement rules:
- Place a node at every point where a person changes direction
- Place a node at every room entrance
- Place a node at every stair/elevator entrance
- Place a node at every building entrance
- Do NOT place nodes in the middle of a straight corridor (unless it is very long, >30m)
- ENTRANCE nodes MUST have GPS coordinates
- ROOM_ENTRANCE nodes MUST be linked to a Room record

---

## 6. Indoor Navigation Edges

Edges connect waypoints and represent walkable paths.

For each edge:

| Field | Description | Example | Required |
|---|---|---|---|
| `from_node_name` | Name of starting node | "A Corridor Junction" | YES |
| `to_node_name` | Name of ending node | "A-101 Entrance" | YES |
| `distance_meters` | Measured walking distance | 12.5 | IF MEASURED |
| `edge_type` | Type of path | "WALKING" | YES |
| `accessible` | Wheelchair accessible | true | YES |
| `floor_change` | Whether this crosses floors | false | YES |
| `description` | Physical description | "Straight corridor, tiled floor" | NO |

### Edge types:
- `WALKING` — Standard indoor walking path
- `CORRIDOR` — Main corridor path
- `STAIRS` — Staircase (floor_change=true, requires from/to floor info)
- `ELEVATOR` — Elevator (floor_change=true)
- `RAMP` — Accessible ramp
- `OUTDOOR` — Outdoor path between buildings

### Measurement procedure:
- Use a measuring tape or laser distance meter
- Walk the actual path and measure
- If the path is a straight corridor: measure end-to-end
- If the path has turns: measure each segment separately
- Record the total walking distance, not the straight-line distance
- If distance has NOT been measured: `distance_meters = NULL`
- Do NOT estimate distance from the floor plan scale unless the scale is verified

### Critical rule:
**Edges with NULL distance are excluded from geometric routing.** They record logical connectivity only. A person can walk from A to B, but the system cannot calculate distance or time.

---

## 7. Calibration Points

For each floor plan that will support geometric indoor routing:

| Field | Description | Example | Required |
|---|---|---|---|
| `building_name` | Which building | "Block A" | YES |
| `floor_number` | Which floor | 1 | YES |
| `point_id` | Unique identifier | "CP1" | YES |
| `landmark_description` | Physical reference point | "Northwest corner of building" | YES |
| `gps_latitude` | WGS84 GPS latitude | 26.9308379 | YES |
| `gps_longitude` | WGS84 GPS longitude | 80.9281933 | YES |
| `gps_accuracy_meters` | GPS accuracy | 2.1 | YES |
| `canvas_x` | x coordinate on floor plan image | 45.0 | YES |
| `canvas_y` | y coordinate on floor plan image | 120.0 | YES |
| `capture_date` | When captured | 2026-09-17 | YES |
| `capture_method` | How obtained | "GPS + manual annotation" | YES |
| `source` | Data source | "GPS_RECEIVER" | YES |

### Calibration requirements:
- Minimum 2 points for a similarity transform (scale + rotation + translation)
- Minimum 3 points for a full affine transform (recommended)
- Points must be physically distinct locations on the floor
- Points must not be collinear (for affine transform)
- GPS must be captured at the exact physical point marked on the floor plan
- Canvas coordinates must be measured from the top-left corner of the floor plan image

### What NOT to do:
- Do NOT create calibration points mathematically from floor plan dimensions
- Do NOT use GPS coordinates from nearby buildings as calibration points
- Do NOT reuse calibration points from a different floor
- If no real calibration data exists: `calibration_status = NOT_CALIBRATED`

---

## 8. Vertical Transitions

For each stairwell, elevator, or ramp:

| Field | Description | Example | Required |
|---|---|---|---|
| `building_name` | Which building | "Block A" | YES |
| `transition_type` | STAIRS, ELEVATOR, or RAMP | "STAIRS" | YES |
| `transition_name` | Descriptive name | "Main Stairwell" | YES |
| `from_floor` | Starting floor number | 0 | YES |
| `to_floor` | Ending floor number | 1 | YES |
| `indoor_x` | Canvas x on floor plan | 300.0 | IF SURVEYED |
| `indoor_y` | Canvas y on floor plan | 50.0 | IF SURVEYED |
| `accessible` | Wheelchair accessible | false (stairs) / true (elevator) | YES |
| `capacity` | Maximum simultaneous users | 2 (elevator) | NO |
| `description` | Physical description | "Central stairwell, 16 steps per floor" | NO |

### What NOT to do:
- Do NOT assume a stairwell exists because a building has multiple floors
- Do NOT assume an elevator exists without verifying
- If a building has no elevator, record: `elevator_count = 0`

---

## 9. Accessibility Data

For each accessibility-relevant feature:

| Field | Description | Example | Required |
|---|---|---|---|
| `feature_type` | Type of feature | "WHEELCHAIR_RAMP" | YES |
| `location_description` | Where it is | "North entrance, Block A" | YES |
| `building_name` | Which building | "Block A" | YES |
| `floor_number` | Which floor (if indoor) | 0 | IF INDOOR |
| `is_functional` | Currently working | true | YES |
| `description` | Details | "1:12 slope, handrails both sides" | NO |

### Feature types:
- `WHEELCHAIR_RAMP` — Outdoor or indoor ramp
- `ELEVATOR` — Accessible elevator
- `WIDE_DOORWAY` — Doorway wider than 32 inches
- `ACCESSIBLE_RESTROOM` — Wheelchair-accessible restroom
- `TACTILE_PATH` — Tactile paving for visually impaired
- `HEARING_LOOP` — Induction loop for hearing aids
- `ACCESSIBLE_PARKING` — Designated accessible parking

### Rules:
- Only mark a feature as accessible when you have verified it in person
- Do NOT default unknown infrastructure to accessible
- If accessibility has not been surveyed: record as "NOT SURVEYED"

---

## 10. Data Provenance

Every record must have clear provenance:

| Provenance | Meaning |
|---|---|
| `MUIT_FIELD_SURVEY` | Collected on-site by a survey team |
| `MUIT_ADMIN_PROVIDED` | Provided by MUIT administration |
| `IMPORTED` | Imported from an existing dataset |
| `DEMO` | Approximate/demo data, not real measurements |
| `UNKNOWN` | Provenance cannot be established |

### Verification lifecycle:
1. `UNVERIFIED` — Default state, data has not been reviewed
2. `FIELD_CAPTURED` — GPS captured on-site, awaiting review
3. `REVIEWED` — Admin has reviewed but not fully verified
4. `VERIFIED` — Admin-confirmed real-world data

### Rules:
- Importing data does NOT make it verified
- Only admins can transition to VERIFIED
- Field captures always enter as FIELD_CAPTURED
- Records must include `captured_by` (user ID) and `captured_at` (timestamp)

---

## 11. Data Format for Import

When submitting collected data, use the following formats:

### JSON format for bulk import:
```json
{
  "building": {
    "name": "Block A",
    "code": "BLK_A",
    "floors": 3
  },
  "entrances": [
    {
      "name": "Main Entrance",
      "latitude": 26.9308379,
      "longitude": 80.9281933,
      "accuracy_meters": 3.5,
      "accessible": true
    }
  ],
  "floor_plans": [
    {
      "floor_number": 1,
      "file": "block_a_floor1.png",
      "format": "image/png"
    }
  ],
  "calibration_points": [
    {
      "floor_number": 1,
      "point_id": "CP1",
      "gps_latitude": 26.9308379,
      "gps_longitude": 80.9281933,
      "canvas_x": 45.0,
      "canvas_y": 120.0
    }
  ],
  "rooms": [
    {
      "room_number": "A101",
      "floor_number": 1,
      "type": "CLASSROOM",
      "indoor_x": null,
      "indoor_y": null
    }
  ],
  "waypoints": [
    {
      "name": "A Corridor Junction",
      "floor_number": 1,
      "type": "CORRIDOR_INTERSECTION",
      "indoor_x": 150.5,
      "indoor_y": 200.0
    }
  ],
  "edges": [
    {
      "from": "A Corridor Junction",
      "to": "A-101 Entrance",
      "distance_meters": 12.5,
      "type": "WALKING"
    }
  ]
}
```

### CSV format (alternative):
Separate CSV files for each entity type: `buildings.csv`, `entrances.csv`, `rooms.csv`, `waypoints.csv`, `edges.csv`, `calibration_points.csv`.

---

## 12. What Is NOT Required

To prevent scope creep, the following are explicitly NOT required for the initial pilot:

- Full campus-wide indoor navigation (start with ONE building)
- Turn-by-turn voice navigation
- Real-time occupancy data
- Room booking integration
- Wi-Fi/Bluetooth positioning
- Indoor navigation on floor plan images (geometric routing uses graph only)
- Accessibility audit certification (basic field observations are sufficient)

---

## 13. Current Data Status

### What exists today (Phase 13):
- 19 DEMO outdoor locations (fabricated coordinates from MUIT center)
- 10 DEMO buildings (real names, fabricated geometry)
- 7 DEMO rooms (fabricated)
- 18 DEMO navigation nodes (fabricated, 3 with GPS)
- 34 DEMO navigation edges (fabricated distances)
- 0 real calibration points
- 0 real floor plans
- 0 real indoor coordinates
- 0 real measured distances

### What is needed:
- Everything listed in sections 1-9 above, for at least one building

---

*Document created: Phase 13, September 2026*
*Status: BLOCKED — WAITING FOR REAL MUIT FIELD DATA*
