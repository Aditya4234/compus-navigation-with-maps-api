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
# .env already configured for sqlite:///./campusnav.db
pip install --break-system-packages -r requirements.txt
python3 -m app.db.seed   # seeds buildings, locations, users
uvicorn app.main:app --reload --port 8000
# API at http://localhost:8000, docs at http://localhost:8000/docs
# demo users: admin@campusnav.edu/admin123, student@campusnav.edu/student123
```

**Frontend:**
```bash
cd frontend
npm install
# set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local (or keep demo_key for mock map)
npm run dev
# App at http://localhost:3000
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
DATABASE_URL=postgresql://user:pass@host:5432/campusnav
JWT_SECRET_KEY=...
GOOGLE_MAPS_API_KEY=...
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=...
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
```

## Google Maps Integration
`backend/app/services/maps_service.py` isolates all Maps logic. Tries Google Routes API; falls back to Haversine + speed-based duration if key is demo/missing or request fails. Frontend `CampusMap` uses `@googlemaps/js-api-loader` when a real key is present, otherwise shows a mock grid map with markers.

## API Overview
Base: `/api/v1`
- `POST /auth/register, /auth/login, /auth/me, /auth/logout`
- `GET /locations, /locations/{id}, /locations/search?q=, /locations/nearby?latitude=&longitude=&radius=&category=`
- `POST/PUT/DELETE /locations` (ADMIN)
- `GET/POST/PUT/DELETE /buildings, /rooms, /departments`
- `POST /navigation/route` `{origin:{lat,lng}, destination:{lat,lng}, travel_mode}`
- `GET /navigation/history`, `DELETE /navigation/history/{id}`
- `GET /admin/stats`, `/admin/analytics`

## Sample Coordinates
All seed coordinates are sample-only near Delhi (28.614, 77.209) and do not represent a real university.

## Testing
```bash
cd backend && python3 -m pytest tests/test_api.py -v
cd frontend && npm run build
```

## Project Structure
See `/docs/architecture.md` and `/docs/api.md`.
