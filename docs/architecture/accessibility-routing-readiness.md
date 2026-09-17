# Accessibility Routing Readiness

> Phase 9 — Audit of wheelchair-accessible routing infrastructure and gaps.

---

## 1. Current State

**Schema support**: The accessibility flag exists on both nodes and edges:

| Entity | Field | Type | Default | Purpose |
|---|---|---|---|---|
| NavigationNode | `is_accessible` | Boolean | True | Node is wheelchair accessible |
| NavigationEdge | `accessible` | Boolean | True | Edge is wheelchair accessible |

**Algorithm support**: Both A* and Dijkstra accept an `accessible_only` parameter:

```python
# indoor_service.py:50
def a_star(db, start_id, goal_id, accessible_only=False):
    ...
    if accessible_only:
        query = query.filter(NavigationEdge.accessible == True)
```

**API support**: The indoor route endpoint accepts `accessible` flag:

```python
# indoor.py:110
class IndoorRouteRequest(BaseModel):
    from_node_id: int
    to_node_id: int
    accessible: bool = False
```

**Current data**: All 70 nodes have `is_accessible=True`. All 91 edges have `accessible=True`. No accessibility differentiation exists in the data.

---

## 2. Accessibility Classification

### Node Accessibility

| Node Type | Accessible by Default | Notes |
|---|---|---|
| ROOM_ENTRANCE | Depends | Some rooms may have steps at entrance |
| CORRIDOR_INTERSECTION | ✅ Usually | Corridors are typically accessible |
| STAIRS | ❌ Never | Stairs are not wheelchair accessible |
| ELEVATOR | ✅ Always | Elevator is the accessible alternative |
| ENTRANCE | Depends | Some entrances have steps/ramps |
| FACILITY | Depends | Restrooms may not be accessible |
| CORRIDOR | ✅ Usually | |
| LIFT | ✅ Always | Synonym for elevator |
| TOILET | Depends | Accessible restrooms exist |
| PARKING | ✅ Usually | Accessible parking spaces |
| OTHER | Depends | |

### Edge Accessibility

| Edge Type | Accessible by Default | Notes |
|---|---|---|
| WALKING | ✅ Usually | Flat walking path |
| CORRIDOR | ✅ Usually | Indoor corridor |
| STAIRS | ❌ Never | Not wheelchair accessible |
| ELEVATOR | ✅ Always | Accessible vertical transport |
| OUTDOOR | ✅ Usually | Outdoor path (check for steps) |
| RAMP | ✅ Always | Wheelchair ramp |

---

## 3. Accessible Route Filtering

### How It Works

When `accessible=True` is passed to the routing endpoint:

1. **Edge filtering**: Only edges with `accessible=True` are included in the graph
2. **Node filtering**: All nodes are included (accessibility is on edges, not nodes)
3. **Pathfinding**: A* or Dijkstra runs on the filtered graph
4. **Result**: Route uses only accessible paths

### Limitations

1. **No node-level filtering**: If a node is inaccessible (e.g., room with steps), the accessible edge filtering doesn't prevent routing through it.
2. **No entrance accessibility data**: Building entrances may have steps, but no data distinguishes accessible from inaccessible entrances.
3. **No ramp detection**: RAMP edge type exists but no edges use it in current data.
4. **No slope/gradient data**: No way to filter steep paths.
5. **No door width data**: No way to filter narrow doorways.

---

## 4. Required Data for Accessible Routing

### Priority 1: Entrance Accessibility

Every building entrance needs an accessibility classification:

| Entrance Feature | Accessible? | Data Needed |
|---|---|---|
| Flat entrance (no steps) | ✅ | None |
| Ramp available | ✅ | Ramp edge type |
| Steps only (no ramp) | ❌ | Mark entrance as inaccessible |
| Automatic doors | ✅ | Optional attribute |

**Implementation**: Add `is_accessible` flag to ENTRANCE-type NavigationNodes. Currently all nodes default to `True`.

### Priority 2: Elevator Availability

For multi-floor buildings, elevators must be:
- Located on each floor (ELEVATOR-type nodes)
- Connected between floors (ELEVATOR-type edges with `floor_change=True`)
- Marked as accessible (`accessible=True`)

**Current state**: No elevator nodes or edges exist in the data.

### Priority 3: Ramp Locations

Ramps provide accessible alternatives to stairs:
- Mark ramp locations on floor plans
- Create RAMP-type edges
- Ensure ramp edges connect to accessible corridors

**Current state**: RAMP edge type exists but is unused.

### Priority 4: Accessible Restrooms

Restroom accessibility matters for extended campus visits:
- Mark accessible restrooms (FACILITY or TOILET nodes)
- Include in accessible route recommendations

---

## 5. Accessible Route Response

### Current Response Fields

The route response includes accessibility information:

```json
{
  "success": true,
  "distance_meters": 342.5,
  "duration_seconds": 244.6,
  "floor_changes": 2,
  "stairs_used": false,
  "elevator_used": true,
  "steps": [...]
}
```

**Key fields**:
- `stairs_used`: Whether the route uses any STAIRS edges
- `elevator_used`: Whether the route uses any ELEVATOR edges
- `floor_changes`: Number of floor transitions

### Missing Response Fields

| Field | Purpose | Status |
|---|---|---|
| `accessible_route` | Whether this is an accessible route | Not returned |
| `accessibility_notes` | Human-readable accessibility info | Not returned |
| `alternative_accessible_route` | Accessible alternative if main route is not | Not returned |

---

## 6. Frontend Accessibility

### Current UI

The map page (`/map`) does not expose the `accessible` flag to users. There is no toggle or filter for accessible routes.

### Required UI Elements

| Element | Purpose | Status |
|---|---|---|
| Accessibility toggle | User indicates wheelchair needs | Not implemented |
| Accessible route indicator | Show if route is accessible | Not implemented |
| Elevator marker | Highlight elevator on map | Not implemented |
| Ramp marker | Highlight ramp on map | Not implemented |
| Step-free route option | Prefer routes without stairs | Not implemented |
| Accessibility info in steps | "This route uses an elevator" | Not implemented |

---

## 7. Compliance Standards

### WCAG 2.1 (Web Content Accessibility Guidelines)

- **Level A**: Basic accessibility (screen readers, keyboard navigation)
- **Level AA**: Enhanced accessibility (color contrast, text resize)
- **Level AAA**: Highest accessibility

The navigation system should target **Level AA** for the web interface, with accessible routing as a separate feature.

### ADA (Americans with Disabilities Act)

- Accessible routes must avoid stairs
- Elevators must be available for floor changes
- Ramps must have appropriate slope (1:12 maximum)
- Doorways must be minimum 32" (813mm) wide

### Campus-Specific

MUIT campus accessibility depends on actual building infrastructure. Without field survey data, we cannot claim any building is fully accessible.

---

## 8. Readiness Checklist

| Item | Status | Notes |
|---|---|---|
| `is_accessible` on NavigationNode | ✅ | Schema exists, defaults to True |
| `accessible` on NavigationEdge | ✅ | Schema exists, defaults to True |
| `accessible_only` parameter in pathfinding | ✅ | A* and Dijkstra support it |
| `accessible` parameter in API | ✅ | IndoorRouteRequest has field |
| `stairs_used` / `elevator_used` in response | ✅ | Returned in route result |
| Entrance accessibility data | ❌ | No real data — all nodes default True |
| Elevator nodes/edges | ❌ | No elevator data in graph |
| Ramp nodes/edges | ❌ | No ramp data in graph |
| Accessible restroom data | ❌ | No data |
| Frontend accessibility toggle | ❌ | Not implemented |
| Accessible route indicator in UI | ❌ | Not implemented |
| Floor-to-floor accessible paths | ❌ | No vertical transition data |

**Overall readiness**: Schema and algorithm support exist. Data and UI do not.

---

## 9. Recommendations

1. **Survey building entrances**: Classify each entrance as accessible (flat/ramp) or inaccessible (steps only).
2. **Locate elevators**: For each multi-floor building, identify elevator positions and create ELEVATOR nodes.
3. **Mark accessible restrooms**: Identify accessible restrooms on each floor.
4. **Add frontend toggle**: Allow users to request accessible routes.
5. **Show accessibility info**: Display "This route uses an elevator" or "This route has stairs" in step-by-step directions.
6. **Default to accessible**: When user has not specified preference, offer accessible route as an alternative.
7. **Never claim accessibility without data**: Do not mark any building as "accessible" until entrance/elevator data is verified.
