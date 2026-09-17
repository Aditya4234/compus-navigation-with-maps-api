# Data Model Plan — CampusNav AI

> Phase 0 — Planned entities for the complete system. This is a design document, not the live schema.

---

## Entity Relationship Overview

```
Campus ──1:N──> Building ──1:N──> Floor ──1:N──> Zone ──1:N──> Room
                  │                 │                │              │
                  │                 │                │              └──1:N──> NavigationNode
                  │                 │                └──1:N──> NavigationNode
                  │                 └──1:N──> NavigationNode
                  │
                  ├──1:N──> Department ──N:1──> School
                  ├──1:N──> Location
                  ├──1:N──> Person
                  └──1:N──> NavigationNode

Room ──1:N──> NavigationNode ──N:N──> NavigationEdge
Room ──1:N──> Seat
Room ──1:N──> Timetable
Room ──1:N──> ExamSchedule

User ──N:1──> Department
User ──1:N──> NavigationHistory
User ──1:N──> Timetable

Location ──1:N──> LocationPhoto

CampusDocument ── (embeddings for RAG)
```

---

## Entity Definitions

### Campus

**Purpose**: Top-level container for a university campus.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| name | String(200) | "Maharishi University of Information Technology" |
| code | String(50) Unique | "MUIT" |
| description | Text | |
| latitude | Float | Center point |
| longitude | Float | Center point |
| address | String(500) | |
| is_active | Boolean | |
| created_at | DateTime | |

**Geospatial**: Center coordinates. Future: polygon boundary for campus area.

---

### Building

**Purpose**: A physical building on campus.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| campus_id | FK → Campus | |
| name | String(200) | "Academic Block A" |
| code | String(50) Unique | "BLK-A" |
| description | Text | |
| latitude | Float | Building centroid or entrance |
| longitude | Float | |
| floors | Integer | Number of floors |
| image_url | String(500) | Primary photo |
| is_active | Boolean | |
| created_at / updated_at | DateTime | |

**Geospatial**: Centroid point. Future: building footprint polygon.

---

### Floor

**Purpose**: A single floor within a building. Stores indoor map data.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| building_id | FK → Building | |
| floor_number | Integer | 0=ground, 1=first, etc. |
| floor_name | String(100) | "Ground Floor" |
| map_asset | String(500) | URL to SVG/JSON floor plan |
| width | Integer | Canvas width (default 1000) |
| height | Integer | Canvas height (default 600) |
| svg_data | Text | Inline SVG or JSON floor plan |
| description | Text | |
| is_active | Boolean | |

**Geospatial**: Inherits from building. Indoor coordinates are canvas-relative (x, y).

---

### Zone

**Purpose**: A named area within a floor (e.g., "CSE Zone", "Lab Area").

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| floor_id | FK → Floor | |
| name | String(200) | |
| zone_type | String(50) | "DEPARTMENT", "LABORATORY", etc. |
| x, y | Float | Position on floor canvas |
| width, height | Float | Dimensions on floor canvas |
| description | Text | |

---

### Room

**Purpose**: A specific room within a building/floor.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| building_id | FK → Building | |
| floor_id | FK → Floor | |
| zone_id | FK → Zone | |
| room_number | String(50) | "A-101" |
| name | String(200) | "DBMS Laboratory" |
| floor | Integer | Floor number (denormalized) |
| room_type | Enum(RoomType) | CLASSROOM, LABORATORY, OFFICE, etc. |
| description | Text | |
| capacity | Integer | |
| latitude, longitude | Float | Outdoor GPS (for entrance) |
| x, y, width, height | Float | Indoor canvas coordinates |
| created_at / updated_at | DateTime | |

**Geospatial**: GPS coordinates for outdoor location; canvas coordinates for indoor.

---

### Location

**Purpose**: A named point of interest on campus (may or may not be inside a building).

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| name | String(200) | "Central Library" |
| slug | String(200) Unique | URL-friendly identifier |
| category | Enum(LocationCategory) | BUILDING, GATE, ENTRANCE, OFFICE, AUDITORIUM, LABORATORY, LIBRARY, HOSTEL, FOOD, CANTEEN, PARKING, MEDICAL, SPORTS, WASHROOM, ATM, SECURITY, PATH, LANDMARK, … (Phase 2 extended) |
| description | Text | |
| building_id | FK → Building | Nullable (for outdoor POIs) |
| room_id | FK → Room | Nullable |
| floor | String(50) | "Second Floor" |
| latitude, longitude | Float | GPS coordinates (CHECK: lat −90…90, lng −180…180 on PostgreSQL; API/Pydantic everywhere) |
| accuracy_meters | Float, nullable | GPS fix accuracy; NULL = unknown (CHECK ≥ 0) |
| altitude | Float, nullable | Meters; NULL when unavailable |
| source | Enum(LocationSource) | MANUAL / GPS / IMPORTED / GOOGLE_MAPS_REFERENCE / OTHER |
| captured_at | DateTime, nullable | When the observation was made |
| verification_status | Enum(VerificationStatus), indexed | UNVERIFIED / FIELD_CAPTURED / REVIEWED / VERIFIED (all seed rows: UNVERIFIED) |
| verified_at / verified_by | DateTime / FK → users | Admin verification stamp |
| floor_id | FK → Floor, nullable | Explicit floor linkage (complements building_id / room_id) |
| phone | String(50) | |
| opening_hours | String(200) | |
| marker_color | String(20) | Map marker color |
| is_featured | Boolean | |
| is_active | Boolean | |
| created_at / updated_at | DateTime | |

**Geospatial**: GPS point. Primary entity for search and map display.

---

### Department

**Purpose**: An academic department within a school.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| name | String(200) | "Computer Science and Engineering" |
| code | String(50) Unique | "CSE" |
| school_id | FK → School | |
| building_id | FK → Building | Primary building |
| floor | Integer | Primary floor |
| room_id | FK → Room | Primary office |
| description | Text | |
| head_name | String(200) | HOD name |
| contact | String(50) | |
| email | String(255) | |
| status | String(20) | "active" |

---

### School

**Purpose**: Top-level academic unit (e.g., "School of Engineering").

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| name | String(300) Unique | |
| code | String(50) Unique | "MSET" |
| description | Text | |
| dean_name | String(200) | |
| contact | String(100) | |
| email | String(255) | |
| status | String(20) | |

---

### NavigationNode

**Purpose**: A point in the indoor navigation graph (room entrance, corridor, stairs, elevator).

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| building_id | FK → Building | |
| floor_id | FK → Floor | |
| zone_id | FK → Zone | Nullable |
| room_id | FK → Room | Nullable |
| x, y | Float | Indoor canvas coordinates |
| latitude, longitude | Float | Outdoor GPS (for entrance nodes) |
| node_type | Enum(NodeType) | ROOM_ENTRANCE, CORRIDOR, STAIRS, ELEVATOR, ENTRANCE, etc. |
| name | String(200) | |
| description | Text | |
| is_accessible | Boolean | Wheelchair accessible |
| is_active | Boolean | |

**Geospatial**: Dual coordinates — canvas (x,y) for indoor, GPS (lat,lng) for outdoor entrance nodes.

---

### NavigationEdge

**Purpose**: A connection between two navigation nodes (walking path, stairs, elevator).

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| from_node_id | FK → NavigationNode | |
| to_node_id | FK → NavigationNode | |
| distance | Float | Meters |
| accessible | Boolean | Wheelchair accessible |
| floor_change | Boolean | |
| estimated_time | Float | Seconds |
| edge_type | Enum(EdgeType) | WALKING, CORRIDOR, STAIRS, ELEVATOR, OUTDOOR, RAMP |
| is_active | Boolean | |

---

### Person

**Purpose**: A faculty/staff member with a known campus location.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| name | String(200) | |
| employee_id | String(50) Unique | |
| designation | String(100) | "Professor", "HOD" |
| person_type | Enum | FACULTY, STAFF, STUDENT |
| department_id | FK → Department | |
| building_id | FK → Building | Current building |
| floor_id | FK → Floor | Current floor |
| room_id | FK → Room | Current room/office |
| seat_label | String(50) | "Desk 04" |
| availability | String(100) | "Mon-Fri 10-4" |
| is_public | Boolean | Privacy control |
| email, phone | String | |
| description | Text | |

---

### NavigationHistory

**Purpose**: Record of user navigation requests.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| user_id | FK → User | |
| origin_name | String(200) | |
| origin_latitude, origin_longitude | Float | |
| destination_name | String(200) | |
| destination_latitude, destination_longitude | Float | |
| travel_mode | String(20) | "WALK", "DRIVE", etc. |
| distance | Float | Meters |
| duration | Float | Seconds |
| created_at | DateTime | |

---

### User

**Purpose**: System user (student, faculty, admin).

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| clerk_user_id | String(255) Unique | Nullable (Clerk SSO) |
| student_id | String(100) | University ID |
| name | String(100) | |
| username | String(100) Unique | |
| email | String(255) Unique | |
| password_hash | String(255) | |
| role | Enum(UserRole) | STUDENT, FACULTY, STAFF, VISITOR, ADMIN |
| department_id | FK → Department | |
| is_active | Boolean | |
| created_at / updated_at | DateTime | |

---

### Timetable

**Purpose**: Class schedule entries.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| user_id | FK → User | |
| day_of_week | String(20) | "Monday" |
| start_time | String(20) | "09:00" |
| end_time | String(20) | "10:00" |
| subject | String(200) | |
| room_id | FK → Room | |
| building_id | FK → Building | |

---

### ExamSchedule

**Purpose**: Exam schedule entries.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| subject | String(200) | |
| date | String(50) | "2026-06-10" |
| start_time | String(20) | "09:30" |
| room_id | FK → Room | |
| building_id | FK → Building | |
| description | Text | |

---

### CampusDocument (RAG)

**Purpose**: Campus knowledge documents for RAG retrieval.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| title | String(500) | |
| content | Text | Full document text |
| embedding | JSON | Vector embedding (pgvector in future) |
| source | String(500) | URL or file path |
| category | String(100) | "policy", "guide", "faq" |
| created_at | DateTime | |

**Future**: Replace `embedding` JSON with pgvector column for efficient similarity search.

---

### LocationPhoto (Future)

**Purpose**: Photos associated with campus locations.

| Field | Type | Notes |
|---|---|---|
| id | Integer PK | |
| location_id | FK → Location | |
| building_id | FK → Building | |
| file_path | String(500) | Storage path |
| latitude, longitude | Float | GPS from EXIF |
| captured_at | DateTime | Photo timestamp |
| direction | Float | compass direction (0-360) |
| device_info | String(200) | Camera device |
| verification_status | String(20) | "pending", "verified", "rejected" |
| uploaded_by | FK → User | |
| created_at | DateTime | |

---

## Future Entities (Not Yet Defined)

| Entity | Purpose |
|---|---|
| `Path` | Outdoor walking paths between buildings |
| `Route` | Cached/precomputed routes |
| `ParkingSlot` | Individual parking spaces |
| `Event` | Campus events with location |
| `Notification` | Push notification records |
| `AuditLog` | Admin action tracking |
