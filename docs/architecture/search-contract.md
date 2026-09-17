# Search Contract — CampusNav AI

> Phase 8 — Deterministic campus location search contract.

---

## 1. Overview

CampusNav provides a search API for discovering campus locations by name, description, room number, building name, floor, and category. Results are deduplicated and ordered by match quality.

---

## 2. Endpoint

```
GET /api/v1/locations/search
```

### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `q` | string | Yes | — | Search query (min 1 character) |
| `category` | string | No | — | Filter by LocationCategory enum value |
| `building_id` | int | No | — | Filter by building ID |
| `floor_id` | int | No | — | Filter by floor ID |
| `floor` | string | No | — | Filter by floor name (partial match) |
| `verification_status` | string | No | — | Filter by VerificationStatus enum value |
| `limit` | int | No | 50 | Max results (1-200) |
| `skip` | int | No | 0 | Offset for pagination |

---

## 3. Response Format

```json
[
  {
    "id": 1,
    "name": "Central Library",
    "slug": "central-library",
    "category": "LIBRARY",
    "description": "Main campus library",
    "building_id": 5,
    "room_id": null,
    "floor_id": 3,
    "floor": "Ground",
    "latitude": 26.9301,
    "longitude": 80.9281,
    "accuracy_meters": 5.0,
    "source": "GPS",
    "verification_status": "VERIFIED",
    "is_active": true,
    "is_featured": false,
    "marker_color": "yellow"
  }
]
```

---

## 4. Search Behavior

### Match Tiers (deterministic ordering)

Results are collected from multiple match strategies, each assigned a tier. Lower tier numbers rank higher.

| Tier | Strategy | Example |
|------|----------|---------|
| 1 | Exact name match (case-insensitive) | Query "Central Library" matches "Central Library" |
| 2 | Room number match | Query "101" matches Room.room_number "101" |
| 3 | Name starts with query | Query "Central" matches "Central Library" |
| 4 | Name contains query | Query "Lib" matches "Central Library" |
| 5 | Description contains query | Query "study" matches location with "study rooms" in description |
| 6 | Building name contains query | Query "Block A" matches locations in "Block A" building |
| 7 | Floor field contains query | Query "Ground" matches locations on "Ground" floor |
| 8 | Category name contains query | Query "library" matches category LIBRARY |

### Within Each Tier

Results are sorted alphabetically by name (case-insensitive).

### Deduplication

Each location appears at most once, even if it matches multiple strategies. The tier is determined by the **highest-priority** (lowest tier number) match.

---

## 5. Filtering

Post-filters narrow results after search matching:

| Filter | Behavior |
|--------|----------|
| `category` | Exact match on LocationCategory enum |
| `building_id` | Exact match on building foreign key |
| `floor_id` | Exact match on floor foreign key |
| `floor` | Case-insensitive substring match on floor field |
| `verification_status` | Exact match on VerificationStatus enum |

---

## 6. Inactive Locations

Locations with `is_active = false` are **never** returned by the search endpoint.

---

## 7. Validation

| Input | Response |
|-------|----------|
| `q` missing | 422: "Field required" |
| `q` empty string | 422: "String should have at least 1 character" |
| Invalid `verification_status` | 400: "Unknown verification_status {value}" |
| `limit` < 1 or > 200 | 422: Validation error |
| `skip` < 0 | 422: Validation error |

---

## 8. Empty Results

When no locations match the query, the endpoint returns `200 OK` with an empty array `[]`.

---

## 9. Pagination

Use `skip` and `limit` for pagination:

```
GET /api/v1/locations/search?q=library&limit=10&skip=0   # page 1
GET /api/v1/locations/search?q=library&limit=10&skip=10  # page 2
GET /api/v1/locations/search?q=library&limit=10&skip=20  # page 3
```

---

## 10. Public vs. Admin Search

- The `/locations/search` endpoint returns **all active locations** regardless of verification status. This is used for route planning and admin search.
- The `/locations/public` endpoint returns only `VERIFIED` and `REVIEWED` locations. This is used for the public map display.

---

## 11. Examples

### Search by name
```
GET /api/v1/locations/search?q=library
```
Returns locations with "library" in name, description, building name, or category.

### Search by room number
```
GET /api/v1/locations/search?q=101
```
Returns locations linked to rooms with room_number containing "101".

### Search with category filter
```
GET /api/v1/locations/search?q=P8&category=LABORATORY
```
Returns only LABORATORY locations matching "P8".

### Search with floor filter
```
GET /api/v1/locations/search?q=block&floor=2
```
Returns locations on floor "2" matching "block".

---

## 12. Known Limitations

1. No fuzzy/typo-tolerant search (ILIKE only)
2. No synonym expansion (e.g., "lab" does not automatically match "laboratory")
3. No ranking by proximity to user location
4. No search analytics or logging
