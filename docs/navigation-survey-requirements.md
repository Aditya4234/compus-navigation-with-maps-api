# Navigation Survey Requirements

> Phase 6 — What campus staff must survey to enable full indoor navigation.

---

## 1. Current State

The navigation graph currently has **70 nodes** and **91 edges**, all outdoor. All nodes are connected as a single component. 52 of 52 locations have matching navigation nodes.

The system routes between any two outdoor locations on campus using A* or Dijkstra pathfinding.

---

## 2. Missing Data for Indoor Navigation

To enable indoor navigation (floor plans, stairwells, elevators, cross-building routing), the following must be surveyed:

### 2.1 Building Entrances
- **What**: GPS coordinates of every building entrance/exit
- **Why**: Connect outdoor graph to indoor floor plans
- **Format**: Latitude, longitude, building name, entrance type (main/side/emergency)
- **Example**: "Block A Main Entrance: 26.9308379, 80.9282433"

### 2.2 Stairwells
- **What**: Location of every stairwell in every building
- **Why**: Connect floors vertically
- **Format**: Building, floor, stairwell name, GPS or x,y coordinates
- **Example**: "Block A, Ground Floor, Stairwell A1, x=50, y=20"

### 2.3 Elevators
- **What**: Location of every elevator in every building
- **Why**: Accessible vertical navigation
- **Format**: Building, floor, elevator name, GPS or x,y coordinates, accessibility status
- **Example**: "Block A, Ground Floor, Elevator 1, x=60, y=25, accessible=true"

### 2.4 Floor Plans
- **What**: Floor plan images or coordinates for each floor of each building
- **Why**: Define indoor navigation nodes on each floor
- **Format**: PNG/PDF floor plan + reference coordinates (2-3 GPS points for calibration)
- **Example**: "Block A Ground Floor plan: [image] calibrated to entrance=26.9308,80.9282"

### 2.5 Indoor Waypoints
- **What**: Key indoor locations (room entrances, corridor intersections, lobbies)
- **Why**: Define the indoor navigation graph nodes
- **Format**: Floor plan coordinates (x, y), room number, location type
- **Example**: "Room 101 entrance: x=120, y=80, type=ROOM_ENTRANCE"

### 2.6 Indoor Corridors
- **What**: Connections between indoor waypoints
- **Why**: Define indoor navigation edges
- **Format**: From waypoint, to waypoint, distance (meters), floor, edge type
- **Example**: "Corridor intersection → Room 101: 12m, Ground Floor, CORRIDOR"

### 2.7 Building Dimensions
- **What**: Building footprints (polygon coordinates)
- **Why**: Geofence indoor vs outdoor routing
- **Format**: GPS polygon coordinates for each building
- **Example**: "Block A: [[26.931, 80.928], [26.931, 80.929], ...]"

---

## 3. Survey Method

### Step 1: Building Entrances (GPS)
- Walk to each building entrance
- Record GPS coordinates with phone GPS
- Note entrance name and type

### Step 2: Indoor Waypoints (Floor Plan)
- For each building floor:
  - Mark room entrances on floor plan
  - Mark corridor intersections
  - Mark stairwell and elevator locations
  - Assign x,y coordinates relative to floor plan origin

### Step 3: Indoor Edges (Distance)
- Walk between connected waypoints
- Measure or estimate distance
- Note floor and edge type (CORRIDOR, STAIRS, ELEVATOR)

### Step 4: Stairs & Elevators (Vertical)
- For each stairwell/elevator:
  - Record location on each floor
  - Note if accessible (elevator only)
  - Estimate vertical distance (typically 3-4m per floor)

---

## 4. Priority Order

| Priority | Item | Impact |
|----------|------|--------|
| 1 | Building entrances | Connects outdoor to indoor |
| 2 | Stairwells | Enables vertical navigation |
| 3 | Elevators | Enables accessible vertical navigation |
| 4 | Floor plans | Enables indoor waypoint placement |
| 5 | Indoor waypoints | Enables indoor routing |
| 6 | Indoor corridors | Enables indoor pathfinding |
| 7 | Building dimensions | Enables geofencing |

---

## 5. Data Format for Import

Surveyed data should be provided as JSON matching the existing `phase5_campus_metadata.json` format:

```json
{
  "location_name": "Block A Entrance",
  "location_type": "ENTRANCE",
  "latitude": 26.9308379,
  "longitude": 80.9282433,
  "floor": "ground",
  "building_id": 1,
  "connections": ["Block A Lobby"]
}
```

---

## 6. What NOT to Survey

- **Room furniture**: Not needed for navigation
- **Wall decorations**: Not needed for navigation
- **Temporary obstacles**: Not needed (graph is static)
- **Parking spots**: Already covered by outdoor nodes
