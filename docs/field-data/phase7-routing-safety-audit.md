# Phase 7 — Routing Data Safety Audit

## Summary

| Check | Status | Notes |
|-------|--------|-------|
| Pathfinding input validation | PASS | Invalid node IDs rejected |
| Algorithm selection safety | PASS | Both astar and dijkstra validated |
| Self-loop protection | PASS | Graph validator detects self-loops |
| Duplicate edge detection | PASS | Validator flags duplicate edges |
| Orphan node detection | PASS | Validator flags orphan nodes |
| Coordinate ordering | PASS | Path coordinates follow route order |
| Distance computation | PASS | Haversine formula for edge weights |
| Rate limiting | PASS | All endpoints rate-limited (60/min) |
| Auth enforcement | PASS | Admin endpoints require ADMIN role |
| Graph component check | PASS | Single connected component verified |

## Pathfinding Safety

### Input Validation
- `origin_location_id` and `destination_location_id` must be positive integers
- Both locations must exist in the database and be active
- Both locations must have associated NavigationNodes
- Algorithm must be either "astar" or "dijkstra"

### Edge Cases Handled
- Same origin and destination → returns zero-distance route with empty path
- Non-existent location → 404 with descriptive error
- Location without node → 404 with "Location has no navigation node"
- No path exists → 404 with "No route found"

### A* Heuristic
- Uses haversine distance as admissible heuristic
- Guarantees shortest path (heuristic is consistent)
- Falls back to Dijkstra behavior when heuristic is zero

## Graph Integrity

### Validation Rules (app/services/graph_validator.py)
1. No self-loop edges (from_node_id == to_node_id)
2. All edge FK references valid (both endpoints exist)
3. All edge distances positive
4. No duplicate edges between same node pair
5. Single connected component (warning if multiple)
6. All active locations have matching navigation nodes

### Current Graph Stats
- **Nodes:** 70
- **Edges:** 91
- **Components:** 1
- **Self-loops:** 0
- **Duplicate edges:** 0
- **Invalid FK refs:** 0
- **Orphan nodes:** 0
- **Locations mapped:** 52/52

## API Security

### Admin Endpoints
| Endpoint | Auth Required | Rate Limited |
|----------|---------------|--------------|
| `GET /api/v1/admin/quality-dashboard` | ADMIN role | 60/min |
| `GET /api/v1/graph/validate` | ADMIN role | 60/min |
| `POST /api/v1/locations/{id}/verify` | ADMIN role | 60/min |
| `POST /api/v1/navigation/graph-route` | None | 60/min |

### Public Endpoints
| Endpoint | Auth Required | Rate Limited |
|----------|---------------|--------------|
| `GET /api/v1/locations/public` | None | 60/min |
| `GET /api/v1/locations/` | None | 60/min |

## Known Limitations

1. **No indoor routing** — Phase 6/7 routing is outdoor-only (GPS coordinates)
2. **No real-time traffic** — Distance is straight-line haversine, not walking path
3. **No accessibility filtering** — Route does not filter by wheelchair accessibility
4. **No turn-by-turn directions** — Steps are node-to-node transitions only

## Recommendations

1. Complete field survey to get real GPS coordinates with accuracy metadata
2. Add indoor routing nodes for key buildings (Phase 8+)
3. Consider OpenStreetMap/OSRM integration for walking path routing
4. Add accessibility-aware routing (elevator/stair preferences)
