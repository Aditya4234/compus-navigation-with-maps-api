# Indoor Data Quality

## Overview

The graph validator performs comprehensive data quality checks on the indoor navigation graph. Phase 11 extended these checks with calibration, floor plan, vertical transition, accessibility, and building entrance validation.

## Validation Checks

### Core Graph Integrity

| Check | Severity | Description |
|-------|----------|-------------|
| Self-loop edges | ERROR | Edge from node to itself |
| Invalid FK refs | ERROR | Edge references non-existent node |
| Zero/negative distance | ERROR | Edge with distance ≤ 0 |
| Duplicate edges | WARNING | Multiple edges between same node pair |
| Orphan nodes | WARNING | Node with no connecting edges |
| Disconnected components | WARNING | Graph has multiple disconnected parts |
| Invalid coordinates | ERROR | Latitude/longitude out of range |

### Indoor-Specific Checks

| Check | Severity | Description |
|-------|----------|-------------|
| Indoor nodes no floor | WARNING | Indoor node without floor_id |
| Indoor nodes no building | WARNING | Indoor node with floor_id but no building_id |
| Cross-floor edges | WARNING | Edge crosses floors without floor_change flag |
| Room entrance no room_id | WARNING | ROOM_ENTRANCE node without room link |
| ENTRANCE no GPS | WARNING | ENTRANCE node without GPS coordinates |

### Phase 11: Data Quality Checks

| Check | Severity | Description |
|-------|----------|-------------|
| Rooms without building | WARNING | Room with no building_id |
| Rooms without floor | WARNING | Room with building_id but no floor_id |
| Duplicate room numbers | ERROR | Same room number in building/floor |
| Logical edges no distance | WARNING | Edge with NULL distance (connectivity only) |
| Indoor nodes no coordinates | INFO | Indoor node without x/y or GPS |
| Floors no calibration | WARNING | Floor without calibration data |
| Buildings without entrance | WARNING | Building with no ENTRANCE node |
| Cross-building edges | WARNING | Edge crosses buildings without floor_change |
| Disconnected indoor graph | WARNING | Building has indoor nodes but no edges |
| Geometric edges no distance | WARNING | Non-floor-change edge with NULL distance |

### Calibration Checks

| Check | Severity | Description |
|-------|----------|-------------|
| Floors calibration complete | INFO | Floors with ≥2 calibration points |
| Floors calibration incomplete | WARNING | Floors with <2 calibration points |
| Calibration points total | INFO | Total active calibration points |

### Floor Plan Status Checks

| Check | Severity | Description |
|-------|----------|-------------|
| Floors imported | INFO | Floors with IMPORTED status |
| Floors verified | INFO | Floors with VERIFIED status |
| Floors draft | INFO | Floors with DRAFT status |
| Floors with plan | INFO | Floors with floor plan data |

### Vertical Transition Checks

| Check | Severity | Description |
|-------|----------|-------------|
| Stairs edges | INFO | Count of STAIRS-type edges |
| Elevator edges | INFO | Count of ELEVATOR-type edges |
| Ramp edges | INFO | Count of RAMP-type edges |

### Accessibility Checks

| Check | Severity | Description |
|-------|----------|-------------|
| Inaccessible nodes | INFO | Nodes with is_accessible=False |
| Inaccessible edges | INFO | Edges with accessible=False |

## Interpreting Results

### PASS vs FAIL

- **PASS**: No ERROR-level issues found
- **FAIL**: One or more ERROR-level issues found
- WARNINGs do not cause FAIL but should be reviewed

### Common Issues and Fixes

| Issue | Fix |
|-------|-----|
| "Indoor nodes no floor" | Assign floor_id to indoor nodes |
| "Rooms no floor" | Assign floor_id to rooms |
| "Duplicate room numbers" | Remove duplicate room records |
| "Buildings without entrance" | Create ENTRANCE nodes with GPS |
| "Floors calibration incomplete" | Add calibration points |
| "Cross-floor edges" | Add floor_change=True to vertical edges |
| "Disconnected indoor graph" | Add edges connecting indoor nodes |

## Running Validation

### API
```
GET /api/v1/graph/validate
```

### CLI (pytest)
```bash
cd backend
python3 -m pytest tests/test_phase11_calibration.py -q
```

## Statistics Output

The validator returns stats including:
- `nodes`, `edges`, `components`, `orphan_nodes`
- `indoor_nodes`, `outdoor_nodes`
- `calibration_points_total`
- `floors_calibration_complete`, `floors_calibration_incomplete`
- `floors_imported`, `floors_verified`, `floors_draft`
- `stairs_edges`, `elevator_edges`, `ramp_edges`
- `inaccessible_nodes`, `inaccessible_edges`
- `buildings_without_entrance`
- `rooms_total`, `rooms_no_floor`, `rooms_no_coordinates`
