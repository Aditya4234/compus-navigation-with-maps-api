# Routing Contract — CampusNav AI

> Phase 6 — Deterministic graph-based campus routing contract.

---

## 1. Overview

CampusNav routes users between campus locations using a navigation graph stored in the database. The graph consists of **NavigationNode** (waypoints) and **NavigationEdge** (connections between waypoints). All routing is deterministic — given the same origin and destination, the same route is always returned.

---

## 2. Request Format

### Graph-based route (by node IDs)

```
POST /api/v1/indoor/route
{
  "from_node_id": 1,
  "to_node_id": 32,
  "accessible": false,
  "algorithm": "astar"
}
```

### Location-based route (by location IDs)

```
POST /api/v1/navigation/graph-route
{
  "origin_location_id": 1,
  "destination_location_id": 32,
  "accessible": false,
  "algorithm": "astar"
}
```

### Outdoor route (by coordinates — Google Routes API)

```
POST /api/v1/navigation/route
{
  "origin": {"latitude": 26.930, "longitude": 80.928},
  "destination": {"latitude": 26.929, "longitude": 80.927},
  "travel_mode": "WALK"
}
```

---

## 3. Response Format

### Graph-based route response

```json
{
  "success": true,
  "origin_location_id": 1,
  "destination_location_id": 32,
  "origin_location_name": "Main Gate (IN/OUT)",
  "destination_location_name": "Engineering School",
  "distance_meters": 342.5,
  "duration_seconds": 244.6,
  "distance_text": "342 m",
  "duration_text": "4 min",
  "algorithm": "astar",
  "path_node_ids": [1, 2, 5, 10, 32],
  "path_coordinates": [
    {"latitude": 26.930479, "longitude": 80.92855},
    {"latitude": 26.930452, "longitude": 80.927987},
    {"latitude": 26.930216, "longitude": 80.927392},
    {"latitude": 26.929569, "longitude": 80.927498},
    {"latitude": 26.929442, "longitude": 80.927245}
  ],
  "path_locations": [
    {"location_id": 21, "location_name": "Main Gate (IN/OUT)", "node_id": 1},
    {"location_id": 22, "location_name": "Admission Cell", "node_id": 2},
    {"location_id": 26, "location_name": "Auditorium (A115)", "node_id": 5},
    {"location_id": 30, "location_name": "B103 Programming Lab", "node_id": 10},
    {"location_id": 33, "location_name": "Engineering School", "node_id": 32}
  ],
  "steps": [
    {
      "from_node_id": 1,
      "to_node_id": 2,
      "instruction": "Go from Main Gate (IN/OUT) to Admission Cell",
      "distance_meters": 56.3,
      "duration_seconds": 40.2,
      "distance_text": "56 m",
      "duration_text": "40 sec",
      "edge_type": "OUTDOOR",
      "floor_change": false,
      "accessible": true
    }
  ],
  "floor_changes": 0,
  "stairs_used": false,
  "elevator_used": false,
  "is_multibuilding": false,
  "indoor_outdoor": "outdoor"
}
```

### Unreachable response

```json
{
  "success": false,
  "error": "No route found between the specified locations",
  "detail": "Graph has no path from node 1 to node 99"
}
```

### Validation error

```json
{
  "success": false,
  "error": "Origin location not found",
  "detail": "Location ID 999 does not exist"
}
```

---

## 4. Validation Rules

| Rule | Behavior |
|------|----------|
| Origin location does not exist | 404: "Origin location not found" |
| Destination location does not exist | 404: "Destination location not found" |
| Origin has no navigation node | 404: "Origin location has no navigation node" |
| Destination has no navigation node | 404: "Destination location has no navigation node" |
| Origin = Destination | 400: "Origin and destination cannot be the same" |
| No path exists | 200 with `success: false` and error message |
| Invalid coordinates (outdoor route) | 400: "Invalid coordinates" |
| Same coordinates (outdoor route) | 400: "Origin and destination cannot be same" |

---

## 5. Graph Behavior

### Location → Node Resolution

Each location may have a corresponding NavigationNode identified by matching `(latitude, longitude)` coordinates (rounded to 6 decimal places). When routing by location ID:

1. Look up the Location record
2. Find the NavigationNode with matching coordinates
3. If no matching node exists, return 404

### Pathfinding Algorithm

- **A*** (default): Uses euclidean heuristic for faster convergence
- **Dijkstra**: Used as fallback or when explicitly requested
- Both algorithms operate on the same graph structure

### Distance Calculation

- Edge distances are pre-computed using the **Haversine formula** (meters)
- Walking speed assumption: **1.4 m/s** (~5 km/h)
- Total route distance = sum of edge distances along the path
- Total route duration = sum of edge estimated_times (or distance / 1.4 if not set)

### Route Ordering

- Path is returned as an ordered list of node IDs from origin to destination
- Coordinates are returned in the same order
- Steps describe each edge transition in order

---

## 6. Indoor/Outdoor Classification

The current graph is **outdoor-only**. All edges have `edge_type: "OUTDOOR"` or connection types (CORRIDOR, STAIRS, ELEVATOR) that are part of the original seed data.

- `indoor_outdoor`: "outdoor" for the current graph
- `floor_changes`: 0 (no floor transitions in current data)
- `is_multibuilding`: false (all locations are outdoor waypoints)

---

## 7. Cross-Building Routing

Current graph: all nodes are connected via outdoor edges. Cross-building routing works because the graph is fully connected as a single component.

Future: When indoor floor plans are added, `get_combined_route()` in `indoor_service.py` handles indoor→outdoor→indoor transitions.

---

## 8. Error Codes

| HTTP Status | Meaning |
|-------------|---------|
| 200 | Route found (check `success` field) or no path exists |
| 400 | Invalid input (same location, bad coordinates) |
| 404 | Location or node not found |
| 422 | Request validation failed (Pydantic) |
| 500 | Internal server error |

---

## 9. Known Limitations

1. **Outdoor-only**: No true indoor routing with floor plans
2. **No accessibility filtering**: `accessible` flag exists but no accessible-only routes
3. **No real-time traffic**: Static graph, no dynamic updates
4. **No turn-by-turn**: Steps are edge-level, not turn-level
5. **Walking only**: All routes assume walking speed (1.4 m/s)
