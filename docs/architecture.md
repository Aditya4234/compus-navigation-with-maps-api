# Architecture — CampusNav

```
Users → Next.js (React+TS+Tailwind) → FastAPI → {Campus Services, Navigation, Auth} → PostgreSQL (Buildings/Rooms/Departments/Locations/Users/NavigationHistory) → Google Maps Platform (Maps/Places/Routes)
```

## Frontend
- `app/` pages: /, /login, /register, /dashboard, /map, /navigation, /locations, /locations/[id], /history, /profile, /admin
- `components/map/CampusMap` isolates Maps JS loader; fallback mock when demo key
- `lib/api.ts` axios with JWT interceptor, `hooks/useAuth` context, `lib/utils` category colors

## Backend
- `app/main.py` FastAPI + CORS, Base.metadata.create_all
- `api/` routers: auth, locations, buildings, rooms, departments, navigation, admin
- `models/` SQLAlchemy, `schemas/` Pydantic, `services/maps_service.py` Google Routes wrapper, `core/config`, `core/security`, `core/deps` (get_current_user, require_admin)
- `db/seed.py` sample buildings/locations/users

## Navigation Flow
User selects origin/destination/mode → frontend POST /navigation/route → backend validates coords → maps_service.get_route (try Google Routes v2, else Haversine) → save NavigationHistory → return distance/duration/steps/polyline → frontend renders polyline + instructions.

## Security
JWT HS256, bcrypt, RBAC, active check, env secrets, CORS origins.

## Deployment
Frontend Vercel, backend Railway/Render, managed Postgres. Env vars configured per environment.
