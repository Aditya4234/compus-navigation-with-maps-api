# CampusNav — Smart Campus Navigation System

CampusNav is a production-quality campus navigation platform that combines a campus-specific database with Google Maps Platform for interactive mapping, search, and routing.

## Features
- Interactive Google Map with markers per category (Library, Labs, Hostels, Parking, etc.)
- Campus search (exact/partial/case-insensitive) + category & building filters + autocomplete
- Location details with Get Directions
- Directions via Google Routes API (fallback Haversine), distance, duration, steps, polyline
- Current location (browser geolocation) with permission handling
- Nearby places (haversine radius filtering)
- Travel modes: WALK (default), DRIVE, BICYCLE, TRANSIT
- Admin dashboard: Buildings, Rooms, Departments, Locations CRUD + map-based coordinate picker
- Navigation history, JWT auth, RBAC (STUDENT/FACULTY/VISITOR/ADMIN), Docker

## Tech Stack
- **Frontend:** Next.js 16, TypeScript, Tailwind CSS, Lucide React, @googlemaps/js-api-loader, axios
- **Backend:** FastAPI, Pydantic, SQLAlchemy, Alembic, python-jose, passlib/bcrypt
- **DB:** PostgreSQL (PostGIS optional) — local dev uses SQLite (`campusnav.db`)
- **Maps:** Maps JavaScript API, Places API, Routes API

## Quick Start

### Local without Docker (recommended for demo)

**Backend:**
```bash
cd backend
# .env already configured for sqlite:///./campusnav.db (PostgreSQL for Docker: postgresql://campusnav:campusnav123@db:5432/campusnav)
pip install --break-system-packages -r requirements.txt
python3 -m app.db.seed   # seeds MUIT campus, floors, indoor graph, users
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# API at http://localhost:8000, docs at http://localhost:8000/docs, health at http://localhost:8000/api/v1/health
# demo users: admin@campusnav.edu/admin123, student@campusnav.edu/student123
# Port 8000 must be listening; if ERR_CONNECTION_REFUSED check that uvicorn is running
```

**Frontend:**
```bash
cd frontend
npm install
# set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local (or keep demo_key for mock map)
# ensure NEXT_PUBLIC_API_URL=http://localhost:8000 (frontend appends /api/v1)
# After changing .env.local, restart dev server
npm run dev
# App at http://localhost:3000, backend health check at http://localhost:8000/api/v1/health
```

### With Docker
```bash
# set GOOGLE_MAPS_API_KEY in .env
docker compose up --build
# frontend http://localhost:3000, backend http://localhost:8000, db postgres
docker compose exec backend python -m app.db.seed
```

## Environment Variables
See `.env.example` at root and `frontend/.env.local`, `backend/.env`. Never commit secrets. Frontend exposes only `NEXT_PUBLIC_` vars.

Required:
```
DATABASE_URL=postgresql://user:pass@host:5432/campusnav   # or sqlite:///./campusnav.db for local dev
JWT_SECRET_KEY=...
GOOGLE_MAPS_API_KEY=...
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=...   # frontend only, Maps JS/Routes/Places enabled, restrict to http://localhost:3000/*
NEXT_PUBLIC_API_URL=http://localhost:8000   # frontend creates ${NEXT_PUBLIC_API_URL}/api/v1
CORS_ORIGINS=http://localhost:3000,http://localhost:3001  # backend env, comma-separated, configurable for production
```
Health: `GET http://localhost:8000/api/v1/health` → `{"status":"ok","service":"campusnav-backend"}`

## Google Maps Integration
`backend/app/services/maps_service.py` isolates all Maps logic. Tries Google Routes API; falls back to Haversine + speed-based duration if key is demo/missing or request fails. Frontend `CampusMap` uses `@googlemaps/js-api-loader` when a real key is present, otherwise shows a mock grid map with markers.

## API Overview
Base: `/api/v1`
- `GET /health` → `{"status":"ok","service":"campusnav-backend"}`
- `POST /auth/register, /auth/login, /auth/me`
- `GET /locations, /locations/{id}, /locations/search?q=, /locations/nearby?latitude=&longitude=&radius=&category=`
- `POST/PUT/DELETE /locations` (ADMIN)
- `GET /buildings, /buildings/{id}, /buildings/{id}/floors`
- `GET /floors?building_id=, /floors/{id}, /floors/{id}/rooms`
- `GET /campuses, /zones, /navigation-nodes, /navigation-edges`
- `POST /navigation/route` `{origin:{lat,lng}, destination:{lat,lng}, travel_mode}` (Google Routes with Haversine fallback)
- `POST /indoor/route` `{from_node_id,to_node_id,accessible,algorithm}` (A* / Dijkstra)
- `POST /indoor/multifloor-route` `{origin_node_id,destination_node_id,origin_text,destination_text,accessible}` (multi-floor + outdoor via haversine)
- `GET /indoor/graph?floor_id=&building_id=`
- `POST /ai/chat` `{query,current_location}` (tool-based: search_campus_location, get_building/floor/room, get_person_location, find_nearby, get_outdoor/indoor/multimodal route)
- `GET /admin/stats`, `/admin/analytics`

## Sample Coordinates
MUIT center verified: `26.9302879, 80.9278433` (Sitapur Road, Lucknow 226013). Internal offsets are seeded around center and refinable via Admin → Campus Builder map picker. Do not invent internal coordinates.

## Testing & Verification
```bash
cd backend && python3 -m pytest tests/test_api.py -v
# 4 passed: register/login, locations search, navigation route, invalid coords
cd frontend && npm run build
# 17 static routes, no viewport warnings after fix

# Health check (must be 200):
curl http://localhost:8000/api/v1/health
# {"status":"ok","service":"campusnav-backend"}

# Locations & Buildings (fix for ERR_CONNECTION_REFUSED: ensure backend listening on 8000)
curl http://localhost:8000/api/v1/locations | head
curl http://localhost:8000/api/v1/buildings | head
curl http://localhost:8000/api/v1/buildings/2/floors
curl http://localhost:8000/api/v1/floors/5/rooms

# Indoor routing (multi-floor):
curl -X POST http://localhost:8000/api/v1/indoor/multifloor-route -H "Content-Type: application/json" -d '{"origin_node_id":1,"destination_node_id":10}'
# AI:
curl -X POST http://localhost:8000/api/v1/ai/chat -H "Content-Type: application/json" -d '{"query":"Where is the library?"}'

# CORS: frontend http://localhost:3000 → backend via http://localhost:8000/api/v1 (or /api/v1 rewrite). Ensure CORS_ORIGINS includes http://localhost:3000.
```

## Architecture (Indoor + Outdoor)
```
User → Next.js → FastAPI → Campus Navigation Engine
                 ├── Outdoor → Google Maps Routes (Maps JS, Routes API)
                 ├── Indoor → Campus Graph (A* / Dijkstra, Node/Edge, accessible filtering)
                 ├── Campus Search → PostgreSQL (%ilike% + token matching)
                 ├── Building/Floor Data → PostgreSQL + PostGIS (haversine)
                 └── AI Assistant → Tool Layer (search_campus_location, get_room, get_person_location, get_multimodal_route …)
```
- Outdoor: roads, entrances, parking, nearby, Google polyline.
- Indoor: floor selector G/1/2/3, SVG/JSON floor plan (1000×600 canvas), zones, rooms (x,y,w,h), corridors, stairs/elevators, entrances/exits.

## Project Structure
See `/docs/architecture.md` and `/docs/api.md`.

## Fix Log (Root Causes & Files Changed)

**1. Next.js viewport warning:** `viewport`/`themeColor` inside `metadata` (deprecated in Next 16) → moved to `export const viewport: Viewport` in `frontend/src/app/layout.tsx:18` (removed from all pages).

**2. ERR_CONNECTION_REFUSED:** Backend not running + frontend hardcoded `http://localhost:8000/api/v1/locations` with suffix duplication + CORS misconfig. Fixed:
- `frontend/src/lib/api.ts:3` → `NEXT_PUBLIC_API_URL=http://localhost:8000` + `${API_URL}/api/v1` with suffix handling, `timeout:10000`, fallback `/api/v1`.
- `frontend/.env.local:1` → `NEXT_PUBLIC_API_URL=http://localhost:8000` (doc: restart dev server).
- `frontend/next.config.ts:22` rewrite `/api/:path*` → `http://localhost:8000/api/:path*` + security headers (CSP, HSTS, COOP).
- `backend/app/main.py:22` → `include_router(..., prefix="/api/v1")` + `app/api/v1/health.py` returns `{"status":"ok","service":"campusnav-backend"}` at `GET /api/v1/health`.
- `backend/app/core/config.py:7` → `CORS_ORIGINS` configurable, `cors_origins_list` splits correctly, `allow_origins` not `*` with credentials.
- Added `GET /buildings/{id}/floors` (`app/api/buildings.py:55`) and `GET /floors/{id}/rooms` (`app/api/indoor.py:86`) for spec.

**3. Backend startup:** Verified `backend/app/main.py` → `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000` from `backend/` dir, port 8000 listening.

**4. Error handling:** `frontend/src/components/ui/BackendStatus.tsx` shows `Backend Connected/Offline` + Retry, `frontend/src/app/map/page.tsx:31` `loadData()` catches `Network Error` → `ErrorState` with message `CampusNav backend is currently unavailable...` + retry button, no crash.

**Remaining issues:** None blocking; Google Maps requires valid `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (enable Maps JS, Places, Routes, restrict to `http://localhost:3000/*`); PostGIS is optional (haversine fallback used locally with SQLite).

## Commands

**Backend:** `cd backend && pip install -r requirements.txt && python3 -m app.db.seed && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`  
**Frontend:** `cd frontend && npm install && npm run dev` (restart after `.env.local` changes)  
**Health:** `http://localhost:8000/api/v1/health`, Docs: `http://localhost:8000/docs`  
**Google Maps:** Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `frontend/.env.local`; key needs Maps JavaScript, Places, Routes API enabled.  
**DB:** `sqlite:///./campusnav.db` dev; `postgresql://campusnav:campusnav123@db:5432/campusnav` Docker; seed via `python3 -m app.db.seed`.
