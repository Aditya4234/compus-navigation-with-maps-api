# Location Data Contract — CampusNav AI

> Phase 2 — What a location record means, and the contract a future field-capture client must follow.

---

## 1. What a location record means

A `locations` row is a named point of interest on campus (gate, building entrance,
lab, canteen, parking, …). It links optionally to the campus hierarchy
(`building_id`, `floor_id`, `room_id`) and always carries its own GPS point so
outdoor features (gates, parking, grounds) work without a building.

Every row carries **provenance**:

| Field | Meaning |
|---|---|
| `source` | Where the coordinates came from (`MANUAL`, `GPS`, `IMPORTED`, `GOOGLE_MAPS_REFERENCE`, `OTHER`) |
| `verification_status` | Trust level (`UNVERIFIED`, `FIELD_CAPTURED`, `REVIEWED`, `VERIFIED`) |
| `accuracy_meters` | GPS fix accuracy, or `NULL` when unknown (never invented) |
| `altitude` | Meters above sea level, or `NULL` when unavailable |
| `captured_at` | When the observation was made |
| `verified_at` / `verified_by` | When/who an admin verified it |

---

## 2. Coordinate requirements

- `latitude`: WGS 84 decimal degrees, **−90 … 90** (validated in Pydantic, the API, and — on PostgreSQL — a CHECK constraint).
- `longitude`: WGS 84 decimal degrees, **−180 … 180** (same three layers).
- `accuracy_meters`: **≥ 0** or `NULL`. A negative value is rejected (400/422). `NULL` means "unknown" — clients must send `null`, not `0` or a guess.
- `altitude`: optional, meters; `NULL` when unavailable.
- Reference system: **WGS 84 (EPSG:4326)** everywhere.

---

## 3. GPS accuracy

Latitude/longitude alone are not enough. A capture SHOULD include the fix
accuracy reported by the device (`accuracy_meters: 4.8`). If the device does
not report accuracy, send `null`. The backend never fabricates a value.

---

## 4. Data source

`source` records provenance for every row:

- `MANUAL` — typed in or picked on a map by an admin (also the default).
- `GPS` — observed on-site with a phone/dedicated receiver (default for `/capture`).
- `IMPORTED` — bulk import from an institutional dataset; still needs verification.
- `GOOGLE_MAPS_REFERENCE` — cross-checked against Google Maps satellite/basemap **as a reference only**.
- `OTHER` — anything else; explain in `description`.

**Google Maps boundary.** Google Maps is our basemap, routing, and visual
reference. Our database stores only **our own** campus entities, our own
field-observed coordinates, our own descriptions/photos, and our own
navigation graph. Never scrape Google Maps, never copy Google's proprietary
place database into our tables, and never represent a Google-derived guess as
a verified coordinate. See `docs/field-data/geolocation-strategy.md`.

---

## 5. Verification status

Lifecycle: `UNVERIFIED` → `FIELD_CAPTURED` → `REVIEWED` → `VERIFIED`.

- `UNVERIFIED` — default for every new row, including **all pre-Phase-2 demo/seed rows** (their descriptions are marked `DEMO DATA`).
- `FIELD_CAPTURED` — submitted via `POST /locations/capture` by any authenticated user.
- `REVIEWED` — an admin has looked at the capture but not fully confirmed it.
- `VERIFIED` — admin-confirmed real-world data; the only status safe to treat as authoritative.

---

## 6. Demo vs real data

| | Demo | Real |
|---|---|---|
| `verification_status` | `UNVERIFIED` | `VERIFIED` (after workflow) |
| `source` | `MANUAL` | `GPS` (normally) |
| `description` | contains `DEMO DATA` | field-verified text |
| Coordinates | offsets around MUIT center `26.9302879, 80.9278433` | measured on-site |

Consumers that need trustworthy data filter `verification_status=VERIFIED`.
The single verified reference point today is the MUIT campus center
(`26.9302879, 80.9278433`, Sitapur Road, Lucknow — Google Maps/latlong.net).
All other coordinates are approximate until field-verified.

---

## 7. Capture vs verification

Capture and verification are **separate operations by design**:

- `POST /locations/capture` (any authenticated user) — creates a row forced to `FIELD_CAPTURED`. The request schema has **no** verification fields; sending `verification_status` is rejected with 422. Captures are never featured (`is_featured=false`).
- `POST /locations/{id}/verify` (**admin only**) — transitions status and stamps `verified_at`/`verified_by`. Reverting to `UNVERIFIED` clears the stamp.
- `PUT /locations/{id}` (admin) — ordinary edits. Verification fields are **not** part of the update schema (`extra="forbid"`), so an edit can never silently verify a row (attempts fail with 422).

Example capture payload for a future mobile client:

```json
{
  "name": "North Gate",
  "category": "GATE",
  "latitude": 26.93101,
  "longitude": 80.92802,
  "accuracy_meters": 3.5,
  "altitude": null,
  "source": "GPS",
  "captured_at": "2026-09-16T10:30:00Z",
  "building_id": null,
  "floor_id": null
}
```

Example verification call (admin):

```http
POST /api/v1/locations/42/verify
{ "verification_status": "VERIFIED" }
```

---

## 8. Search, filter, nearest

- `GET /locations` — filters: `category`, `building_id`, `floor_id`, `verification_status`, `source`, `is_active` + `skip`/`limit` pagination.
- `GET /locations/search?q=` — relational name/description/category-substring match + the same filters. No vector/semantic search in this phase.
- `GET /locations/nearby?latitude=&longitude=&radius=&category=&limit=` — backward-compatible list.
- `GET /locations/nearest?...` — same search but returns `{location, distance_meters}` pairs sorted ascending, with `verification_status` filter support. Distances are Haversine meters (fine at campus scale; PostGIS remains a documented future option).

---

## 9. Categories

`LocationCategory` now covers: `BUILDING`, `DEPARTMENT`, `CLASSROOM`,
`LABORATORY`, `LIBRARY`, `HOSTEL`, `FOOD`, `CANTEEN`, `PARKING`, `MEDICAL`,
`SPORTS`, `ADMINISTRATION`, `EXAMINATION`, `OFFICE`, `AUDITORIUM`, `GATE`,
`ENTRANCE`, `WASHROOM`, `ATM`, `SECURITY`, `PATH`, `LANDMARK`, `OTHER`.
The enum is the single vocabulary — no string-based business logic elsewhere.
`Room.room_type` remains the separate indoor vocabulary.

---

## 10. Future photo relationship

Photos are **not** implemented in Phase 2. The planned shape (see
`docs/field-data/photo-strategy.md`) is a `location_photos` table:

```
Location 1:N LocationPhoto
  file_path / object key (filesystem now, object storage later — never a DB blob)
  captured_at, latitude, longitude, accuracy_meters
  direction_degrees, device_info, photo_type, description
  verification_status, uploaded_by
```

Photo verification will reuse the same status vocabulary as locations.
