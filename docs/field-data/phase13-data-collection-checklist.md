# Phase 13 Data Collection Checklist

**Precise checklist for field surveyors collecting real MUIT indoor data.**

---

## Instructions

1. Select ONE building to survey
2. Complete each section in order
3. Check off each item only when the data has been actually collected
4. If an item cannot be collected, mark it as "NOT SURVEYED" — do NOT guess
5. Submit all data as JSON or CSV files to the project repository

---

## PRE-SURVEY

- [ ] Identify the building to survey
- [ ] Obtain floor plan images from MUIT administration (if available)
- [ ] Charge GPS device (phone or dedicated receiver)
- [ ] Bring measuring tape or laser distance meter
- [ ] Bring camera for reference photos
- [ ] Bring this checklist

---

## SECTION 1: Building Identity

- [ ] Building name: _______________
- [ ] Building code: _______________
- [ ] Number of floors: _______________
- [ ] Floor names listed: _______________
- [ ] Building description/purpose: _______________

---

## SECTION 2: Building Entrances

For each entrance (complete for ALL entrances):

### Entrance 1:
- [ ] Entrance name: _______________
- [ ] Is main entrance: YES / NO
- [ ] GPS latitude: _______________
- [ ] GPS longitude: _______________
- [ ] GPS accuracy (meters): _______________
- [ ] Capture date: _______________
- [ ] Capture method: _______________
- [ ] Accessible (wheelchair): YES / NO
- [ ] Reference photo taken: YES / NO
- [ ] Physical description: _______________

### Entrance 2 (if applicable):
- [ ] Entrance name: _______________
- [ ] Is main entrance: YES / NO
- [ ] GPS latitude: _______________
- [ ] GPS longitude: _______________
- [ ] GPS accuracy (meters): _______________
- [ ] Capture date: _______________
- [ ] Capture method: _______________
- [ ] Accessible (wheelchair): YES / NO
- [ ] Reference photo taken: YES / NO
- [ ] Physical description: _______________

(Repeat for additional entrances)

---

## SECTION 3: Floor Plans

For each floor:

### Floor 1 (Ground Floor):
- [ ] Floor plan file obtained: YES / NO
- [ ] File name: _______________
- [ ] File format: _______________
- [ ] Source (who provided it): _______________
- [ ] Date obtained: _______________
- [ ] Floor plan shows rooms: YES / NO
- [ ] Floor plan shows corridors: YES / NO
- [ ] Floor plan shows stairs: YES / NO
- [ ] Floor plan shows elevators: YES / NO

### Floor 2 (First Floor):
- [ ] Floor plan file obtained: YES / NO
- [ ] File name: _______________
- [ ] File format: _______________
- [ ] Source: _______________
- [ ] Date obtained: _______________

(Repeat for additional floors)

---

## SECTION 4: Calibration Points

For each floor plan, collect calibration control points:

### Floor 1:
- [ ] Minimum 3 calibration points collected: YES / NO
- [ ] Points are NOT collinear: YES / NO

#### Point CP1:
- [ ] Landmark description: _______________
- [ ] GPS latitude: _______________
- [ ] GPS longitude: _______________
- [ ] GPS accuracy (meters): _______________
- [ ] Canvas x (pixels from left): _______________
- [ ] Canvas y (pixels from top): _______________
- [ ] Capture date: _______________

#### Point CP2:
- [ ] Landmark description: _______________
- [ ] GPS latitude: _______________
- [ ] GPS longitude: _______________
- [ ] GPS accuracy (meters): _______________
- [ ] Canvas x: _______________
- [ ] Canvas y: _______________
- [ ] Capture date: _______________

#### Point CP3:
- [ ] Landmark description: _______________
- [ ] GPS latitude: _______________
- [ ] GPS longitude: _______________
- [ ] GPS accuracy (meters): _______________
- [ ] Canvas x: _______________
- [ ] Canvas y: _______________
- [ ] Capture date: _______________

(Repeat for additional floors)

---

## SECTION 5: Rooms

List ALL rooms on each floor:

### Floor 1:

| # | Room Number | Room Name | Type | Indoor X | Indoor Y |
|---|---|---|---|---|---|
| 1 | __________ | __________ | __________ | ________ | ________ |
| 2 | __________ | __________ | __________ | ________ | ________ |
| 3 | __________ | __________ | __________ | ________ | ________ |
| 4 | __________ | __________ | __________ | ________ | ________ |
| 5 | __________ | __________ | __________ | ________ | ________ |

(Continue for all rooms on Floor 1)

Room types: CLASSROOM, LABORATORY, OFFICE, SEMINAR_HALL, EXAMINATION_HALL, TOILET, STORAGE, OTHER

**Important:** Indoor X/Y should be NULL if not measured on the floor plan.

### Floor 2:

| # | Room Number | Room Name | Type | Indoor X | Indoor Y |
|---|---|---|---|---|---|
| 1 | __________ | __________ | __________ | ________ | ________ |
| 2 | __________ | __________ | __________ | ________ | ________ |
| 3 | __________ | __________ | __________ | ________ | ________ |

(Continue for all rooms)

---

## SECTION 6: Indoor Waypoints

Place navigation waypoints at:
- Every room entrance
- Every corridor intersection
- Every stair/elevator entrance
- Every building entrance (indoor side)
- Every major direction change in corridors

### Floor 1 Waypoints:

| # | Name | Type | Indoor X | Indoor Y | Accessible |
|---|---|---|---|---|---|
| 1 | __________ | __________ | ________ | ________ | YES/NO |
| 2 | __________ | __________ | ________ | ________ | YES/NO |
| 3 | __________ | __________ | ________ | ________ | YES/NO |
| 4 | __________ | __________ | ________ | ________ | YES/NO |
| 5 | __________ | __________ | ________ | ________ | YES/NO |

Waypoint types: ROOM_ENTRANCE, CORRIDOR_INTERSECTION, CORRIDOR, STAIRS, ELEVATOR, RAMP, ENTRANCE, TOILET, FACILITY, PARKING, OTHER

**Important:** Indoor X/Y should be NULL if not measured on the floor plan.

---

## SECTION 7: Indoor Edges

Connect waypoints with edges. Measure actual walking distance.

### Floor 1 Edges:

| # | From Node | To Node | Distance (m) | Type | Accessible | Floor Change |
|---|---|---|---|---|---|---|
| 1 | __________ | __________ | __________ | __________ | YES/NO | YES/NO |
| 2 | __________ | __________ | __________ | __________ | YES/NO | YES/NO |
| 3 | __________ | __________ | __________ | __________ | YES/NO | YES/NO |
| 4 | __________ | __________ | __________ | __________ | YES/NO | YES/NO |
| 5 | __________ | __________ | __________ | __________ | YES/NO | YES/NO |

Edge types: WALKING, CORRIDOR, STAIRS, ELEVATOR, RAMP, OUTDOOR

**Important:** Distance should be NULL if not measured. Do NOT estimate.

---

## SECTION 8: Vertical Transitions

For each stairwell, elevator, or ramp:

| # | Name | Type | From Floor | To Floor | Accessible | Indoor X | Indoor Y |
|---|---|---|---|---|---|---|---|
| 1 | __________ | __________ | ____ | ____ | YES/NO | ________ | ________ |
| 2 | __________ | __________ | ____ | ____ | YES/NO | ________ | ________ |

Types: STAIRS, ELEVATOR, RAMP

**Important:** Only record transitions that actually exist. Do NOT assume.

---

## SECTION 9: Accessibility

- [ ] Wheelchair-accessible entrances identified: _______________
- [ ] Elevators identified: _______________
- [ ] Ramps identified: _______________
- [ ] Accessible restrooms identified: _______________
- [ ] Any accessibility barriers noted: _______________

---

## POST-SURVEY

- [ ] All GPS readings have accuracy values recorded
- [ ] All canvas coordinates are NULL where not measured (NOT 0, NOT guessed)
- [ ] All distances are NULL where not measured (NOT estimated)
- [ ] All reference photos are saved
- [ ] All floor plan files are preserved
- [ ] Data is formatted as JSON or CSV
- [ ] Provenance is marked as MUIT_FIELD_SURVEY for all field-collected data
- [ ] No fabricated data has been included

---

## SUBMISSION

Submit the following files:

1. `building.json` — Building identity and entrance GPS
2. `floor_plans/` — Directory with floor plan image files
3. `calibration_points.json` — GPS-to-canvas calibration data
4. `rooms.json` — Room list with floor assignments
5. `waypoints.json` — Indoor navigation nodes
6. `edges.json` — Connections between waypoints
7. `vertical_transitions.json` — Stairs/elevators/ramps
8. `accessibility.json` — Accessibility features
9. `reference_photos/` — Directory with reference photos

---

*Checklist created: Phase 13, September 2026*
*Status: BLOCKED — WAITING FOR REAL MUIT FIELD DATA*
