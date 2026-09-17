# Current Architecture — CampusNav AI

> Phase 0 Audit — Last updated: 2026-09-16

## Project Overview

CampusNav is an existing campus navigation system for **Maharishi University of Information Technology (MUIT)**, Lucknow. The codebase contains a working prototype with indoor/outdoor navigation, an AI agent, and an admin panel. This document records the **actual current state** of the repository.

---

## Frontend

| Property | Value |
|---|---|
| Framework | Next.js 16.3.2 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS v4 |
| Package Manager | npm (lockfile v3) + bun.lock present |
| State | React Context (`useAuth` hook) |
| HTTP Client | Axios (`lib/api.ts`) |
| Maps | `@googlemaps/js-api-loader` |
| Auth | Clerk (`@clerk/nextjs`) + local JWT fallback |
| Mobile | Capacitor (Android target) |
| Icons | Lucide React |

### Pages (src/app/)

| Route | Purpose |
|---|---|
| `/` | Landing/home page with SVG campus illustration |
| `/login` | Email/password login |
| `/register` | Registration |
| `/dashboard` | User dashboard |
| `/map` | Interactive campus map (Google Maps or mock) |
| `/navigation` | Route planner and directions |
| `/locations` | Campus location listing |
| `/buildings` | Building listing |
| `/admin` | Admin CRUD dashboard |
| `/ai` | AI chat assistant |
| `/ai-assistant` | AI assistant (alternate route) |
| `/history` | Navigation history |
| `/profile` | User profile |
| `/directory` | Campus directory |
| `/faculty` | Faculty listing |
| `/exams` | Exam schedule |
| `/timetable` | Class timetable |
| `/forgot-password` | Password reset |

### Components (src/components/)

| Directory | Contents |
|---|---|
| `map/` | `CampusMap`, `CampusMapAdmin`, `CampusMapPublic` |
| `ui/` | `Navbar`, `BackendStatus`, `ConditionalChrome`, `MobileBottomNav`, `index.tsx` |
| `auth/` | Authentication components |
| `ai/` | AI chat interface components |
| `indoor/` | Indoor navigation components |
| `common/` | Shared components |
| `pwa/` | `RegisterSW` (service worker) |

### Services (src/services/)

| File | Purpose |
|---|---|
| `authService.ts` | Login, register, token management |
| `locationService.ts` | Location CRUD API calls |
| `navigationService.ts` | Navigation/routing API calls |
| `aiService.ts` | AI chat API calls |

### Key Configuration

- **API URL**: `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`), frontend appends `/api/v1`
- **API Rewrites**: `next.config.ts` rewrites `/api/:path*` to backend
- **Google Maps**: Requires `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`; falls back to SVG mock map when demo/missing
- **CSP**: Configured for Google Maps, Clerk, and localhost backend
- **Clerk**: Optional; when `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is empty, uses local JWT auth

---

## Backend

| Property | Value |
|---|---|
| Framework | FastAPI 0.110.0 |
| Language | Python 3.12 |
| ORM | SQLAlchemy 2.0.29 |
| Migrations | Alembic 1.13.1 |
| Validation | Pydantic 2.6.3 |
| Auth | python-jose (JWT HS256) + passlib/bcrypt |
| Server | Uvicorn 0.29.0 |

### API Routes (all under `/api/v1`)

| Module | Routes |
|---|---|
| `auth.py` | `POST /register`, `POST /login`, `GET /me`, `POST /clerk/session`, `POST /clerk/webhook` |
| `locations.py` | `GET /locations`, `GET /locations/{id}`, `GET /locations/search`, `GET /locations/nearby`, `POST/PUT/DELETE /locations` |
| `buildings.py` | `GET /buildings`, `GET /buildings/{id}`, `GET /buildings/{id}/floors` |
| `rooms.py` | `GET /rooms`, `GET /rooms/{id}` |
| `departments.py` | `GET /departments`, `POST/PUT/DELETE /departments` |
| `navigation.py` | `POST /navigation/route` |
| `admin.py` | `GET /admin/stats`, `GET /admin/analytics` |
| `indoor.py` | Campus, Floor, Zone, Node, Edge, Person, Faculty, School, Timetable CRUD + `POST /indoor/route`, `POST /indoor/multifloor-route`, `GET /indoor/graph` |
| `ai_agent.py` | `POST /ai/chat` |
| `health.py` | `GET /health` |

### Services

| File | Purpose |
|---|---|
| `maps_service.py` | Google Routes API wrapper with Haversine fallback |
| `indoor_service.py` | A* and Dijkstra indoor pathfinding, multi-floor routing, combined indoor-outdoor routing |
| `ai_agent.py` | Rule-based intent detection, campus search, person lookup, timetable/exam queries, local LLM (Ollama) fallback |

### Core

| File | Purpose |
|---|---|
| `config.py` | Pydantic Settings: env vars, CORS, Clerk config, production validation |
| `security.py` | Password hashing, JWT creation/verification |
| `deps.py` | FastAPI dependencies (get_current_user, require_admin) |
| `clerk.py` | Clerk JWKS verification, webhook signature validation |

### Middleware

| File | Purpose |
|---|---|
| `rate_limit.py` | Per-IP rate limiting (configurable RPM) |

### Configuration

- **Database**: `DATABASE_URL` — SQLite (`sqlite:///./campusnav.db`) for local dev, PostgreSQL for Docker
- **JWT**: `JWT_SECRET_KEY`, `JWT_ALGORITHM=HS256`, `JWT_EXPIRE_MINUTES=1440`
- **Google Maps**: `GOOGLE_MAPS_API_KEY` — demo key triggers Haversine fallback
- **CORS**: `CORS_ORIGINS` — comma-separated origins (default `http://localhost:3000`)
- **Clerk**: Optional; `CLERK_ISSUER` + `CLERK_PUBLISHABLE_KEY` enable Clerk auth; local JWT remains as dev fallback
- **Ollama**: `OLLAMA_URL`, `OLLAMA_MODEL`, `LOCAL_LLM_ENABLED` for local LLM fallback
- **Rate Limit**: `RATE_LIMIT_RPM=120`

---

## Database

### Local Development

- **Engine**: SQLite (`campusnav.db`)
- **Schema**: `Base.metadata.create_all()` on startup + `ensure_schema()` for SQLite column migrations
- **No Alembic migrations run** in local dev (SQLite auto-created)

### Docker

- **Engine**: PostgreSQL 15 Alpine
- **Connection**: `postgresql://campusnav:campusnav123@db:5432/campusnav`
- **Alembic**: Configured (`alembic.ini` + `alembic/` directory present)

### Models

| Model | Table | Key Fields |
|---|---|---|
| `User` | `users` | id, clerk_user_id, name, username, email, password_hash, role (enum), department_id |
| `Building` | `buildings` | id, campus_id, name, code, latitude, longitude, floors |
| `Room` | `rooms` | id, building_id, floor_id, room_number, room_type (enum), x/y/width/height |
| `Department` | `departments` | id, name, code, school_id, building_id, floor, head_name |
| `School` | `schools` | id, name, code, dean_name |
| `Location` | `locations` | id, name, slug, category (enum), building_id, room_id, latitude, longitude |
| `NavigationHistory` | `navigation_history` | id, user_id, origin/dest lat/lng, travel_mode, distance, duration |
| `Campus` | `campuses` | id, name, code, latitude, longitude, address |
| `Floor` | `floors` | id, building_id, floor_number, floor_name, width, height, svg_data |
| `Zone` | `zones` | id, floor_id, name, zone_type, x/y/width/height |
| `NavigationNode` | `navigation_nodes` | id, building_id, floor_id, room_id, x/y, latitude/longitude, node_type (enum) |
| `NavigationEdge` | `navigation_edges` | id, from_node_id, to_node_id, distance, edge_type (enum), accessible, floor_change |
| `Person` | `people` | id, name, employee_id, department_id, building_id, floor_id, room_id, is_public |
| `Seat` | `seats` | id, room_id, label, person_id |
| `Timetable` | `timetables` | id, user_id, day_of_week, start/end_time, subject, room_id |
| `ExamSchedule` | `exam_schedules` | id, subject, date, start_time, room_id |
| `CampusDocument` | `campus_documents` | id, title, content, embedding (JSON) |

### Seed Data

`backend/app/db/seed.py` creates demo data for:
- 10 buildings (with MUIT center coordinates as base)
- 7 rooms
- 8 departments
- 16 locations
- 3 demo users (admin, student, faculty)
- 1 campus
- 8 schools
- Floors, zones, navigation nodes/edges
- 4 people, 3 timetable entries, 2 exam entries

**IMPORTANT**: All seed data is DEMO data. Internal GPS offsets are computed from the verified MUIT center (`26.9302879, 80.9278433`) but are approximate. Building descriptions are marked "DEMO DATA — VERIFY WITH MUIT ADMINISTRATION."

---

## Infrastructure

### Docker Compose

| Service | Image | Port |
|---|---|---|
| `db` | `postgres:15-alpine` | 5432 |
| `ollama` | `ollama/ollama:latest` | 11434 |
| `backend` | Custom (./backend) | 8000 |
| `frontend` | Custom (./frontend) | 3000 |

### CI/CD

- **GitHub Actions**: `.github/workflows/ci.yml`
  - Backend: Python 3.12, install requirements, `pytest tests/test_api.py -v`
  - Frontend: Node 20, `npm ci`, `npm run build`, `npm run lint`

### Environment Files

| File | Purpose |
|---|---|
| `.env.example` | Root env template (all vars) |
| `backend/.env` | Backend runtime config (exists, gitignored) |
| `frontend/.env.local` | Frontend runtime config (exists, gitignored) |

---

## Testing

| Framework | Location | Command |
|---|---|---|
| pytest | `backend/tests/test_api.py` | `cd backend && python3 -m pytest tests/test_api.py -v` |
| ESLint | `frontend/` | `cd frontend && npm run lint` |
| Next.js build | `frontend/` | `cd frontend && npm run build` |

### Existing Tests

`backend/tests/test_api.py`:
1. `test_register_and_login` — register + login flow
2. `test_locations_search` — search endpoint
3. `test_navigation_route` — route calculation
4. `test_invalid_coordinates` — validation
5. `test_clerk_session_requires_config` — Clerk integration
6. `test_clerk_webhook_syncs_user` — webhook user sync

---

## What is Implemented

- Full CRUD for buildings, rooms, departments, locations, schools
- Outdoor navigation via Google Routes API (with Haversine fallback)
- Indoor navigation graph (A*, Dijkstra, multi-floor routing, combined indoor-outdoor)
- AI agent with intent detection and rule-based campus search
- JWT authentication with RBAC (STUDENT/FACULTY/STAFF/VISITOR/ADMIN)
- Clerk integration (optional, dev fallback to local JWT)
- Rate limiting middleware
- Request ID tracking
- CORS configuration
- Production secret validation
- Admin dashboard
- PWA support (service worker)
- Mobile Capacitor target (Android)
- CI pipeline (GitHub Actions)

## What is Missing / Incomplete

- **No real campus GPS data** — seed data uses computed offsets from MUIT center
- **No real photos** — no photo collection system
- **No vector embeddings / RAG** — `CampusDocument` model exists but no embedding pipeline
- **No real timetable integration** — demo entries only
- **No real exam integration** — demo entries only
- **No Alembic migration history** — SQLite uses `create_all` + manual column adds
- **No comprehensive test suite** — only 6 API tests
- **No frontend tests**
- **No E2E tests**
- **No PostGIS** — using Haversine in Python (works but less efficient than spatial queries)
- **No real OpenStreetMap / MapLibre** — only Google Maps JS API
- **Seed data requires verification** — all building locations, rooms, departments are approximate
