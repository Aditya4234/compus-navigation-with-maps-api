# Indoor Routing Pilot

## Status: BLOCKED

## Overview

The indoor routing pilot aims to enable A*/Dijkstra pathfinding within MUIT buildings using real indoor navigation graphs. This pilot is currently BLOCKED because genuine indoor data has not been collected.

## Required Data for Pilot

| Data Type | Status | Required For |
|-----------|--------|--------------|
| Building identity | ✅ Available | Building selection |
| Floor plan image | ❌ Not available | Visual navigation |
| Building entrance GPS | ❌ Not available | Outdoor→indoor transition |
| Room numbers | ✅ 32 real MUIT rooms | Waypoint selection |
| Indoor waypoints (x,y) | ❌ Not surveyed | Physical node placement |
| Indoor edges + distances | ❌ Not measured | Physical routing |
| Calibration points | ❌ Not created | GPS↔canvas transform |
| Vertical transitions | ❌ Not surveyed | Multi-floor routing |
| Accessibility data | ❌ Not verified | Accessible routing |

## Routing Modes

### Logical Routing (Currently Active)

- Uses NULL-distance edges for connectivity-only navigation
- Room-to-room sequencing without physical distances
- Suitable for: "Which rooms are on this floor?" queries
- Not suitable for: "How far is room A from room B?"

### Geometric Routing (BLOCKED)

- Uses measured distances between nodes with physical coordinates
- Enables A*/Dijkstra with actual meters
- Requires: node x/y, edge distances, calibration, verified data
- Suitable for: "Shortest path from Room 101 to Library"

## Safety Rules

1. Geometric routing disabled for floors without sufficient calibration
2. NULL-distance edges excluded from physical pathfinding
3. Logical edges remain for connectivity queries
4. Unverified data not exposed through public navigation
5. No fabricated distances or coordinates

## Data Collection Workflow

### Step 1: Building Selection
- Identify first MUIT building for pilot
- Obtain building floor plans from administration

### Step 2: Floor Plan Import
- Upload floor plan images via admin UI
- Record provenance and source

### Step 3: Entrance GPS
- Survey building entrance GPS coordinates
- Create ENTRANCE nodes with GPS

### Step 4: Indoor Waypoint Survey
- Place nodes at room entrances, corridor intersections, stairs, elevators
- Measure canvas positions on floor plan

### Step 5: Edge Measurement
- Measure distances between connected nodes
- Record edge types (walking, stairs, elevator, ramp)

### Step 6: Calibration
- Create 2+ calibration points per floor
- Link GPS to canvas coordinates
- Verify calibration accuracy

### Step 7: Verification
- Admin reviews all data
- Marks calibration as VERIFIED
- Enables geometric routing

## Current Graph Statistics

- Outdoor nodes: 70
- Outdoor edges: 91
- Indoor nodes: 0 (with physical coordinates)
- Indoor edges: 0 (with measured distance)
- Real MUIT rooms: 32 (all without indoor coordinates)
- Buildings: 10 (all DEMO, no real entrance GPS)
- Floors: 0
- Calibration points: 0
