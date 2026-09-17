# CampusNav AI — Smart Campus Navigation System

> Private digital campus navigation and AI assistance system for **Maharishi University of Information Technology (MUIT)**, Lucknow.

---

## Current Status

**Phase 3 — Field Collection Tooling** complete.

The codebase contains a working prototype with:
- Interactive campus map (Google Maps or SVG fallback)
- Outdoor navigation (Google Routes API with Haversine fallback)
- Indoor navigation (A*, Dijkstra, multi-floor routing)
- AI campus assistant (rule-based + local LLM stub)
- Admin dashboard (CRUD for buildings, rooms, departments, locations)
- JWT authentication with RBAC
- Optional Clerk SSO integration
- **Alembic migrations** for reproducible schema management
- **Reliable test suite** (58 tests, all passing)
- **Location data foundation**: GPS accuracy, source tracking, verification workflow (`UNVERIFIED` → `FIELD_CAPTURED` → `REVIEWED` → `VERIFIED`), field-capture API contract, nearest-location search with meter distances
- **Field collection**: mobile-friendly GPS capture (`/capture`), offline-tolerant draft/outbox queue, my-captures list (`/captures`), admin review queue + verification (`/review`), validated photo upload linked to locations

**All seed data is DEMO data** (`verification_status=UNVERIFIED`). Real campus GPS data must be collected and verified before production use.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, TypeScript, Tailwind CSS, Lucide React |
| Backend | FastAPI, Python 3.12, SQLAlchemy, Alembic |
| Database | SQLite (local dev), PostgreSQL (Docker) |
| Auth | JWT HS256 + bcrypt, optional Clerk SSO |
| Maps | Google Maps Platform (Maps JS, Routes, Places) |
| Indoor | A*, Dijkstra, navigation graph (nodes + edges) |
| AI | Rule-based intent detection, Ollama (local LLM) |
| Mobile | Capacitor (Android target) |
| CI | GitHub Actions |
| Container | Docker Compose |

---

## Quick Start

### Local Development (Recommended)

**Backend:**
```bash
cd backend
pip install --break-system-packages -r requirements.txt
python3 -m app.db.seed
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# API: http://localhost:8000
# Docs: http://localhost:8000/docs
# Health: http://localhost:8000/api/v1/health
# Demo users: admin@muit.in/admin123, student@muit.in/student123, faculty@muit.in/faculty123
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
# App: http://localhost:3000
```

### With Docker
```bash
docker compose up --build
docker compose exec backend python -m app.db.seed
# Frontend: http://localhost:3000
# Backend: http://localhost:8000
```

---

## Database Migrations

This project uses **Alembic** for database schema management. All schema changes must go through migrations.

```bash
cd backend

# Check current migration state
alembic current

# Apply all pending migrations
alembic upgrade head

# Generate a new migration after model changes
alembic revision --autogenerate -m "description of changes"

# Rollback one migration
alembic downgrade -1

# View migration history
alembic history
```

**Important**: Always review generated migrations before applying. See `docs/development/database-migrations.md` for the complete workflow.

---

## Environment Variables

Copy `.env.example` to `.env` (backend) and `frontend/.env.local` (frontend). Never commit secrets.

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | SQLite or PostgreSQL connection string |
| `JWT_SECRET_KEY` | Yes | JWT signing secret (32+ chars in production) |
| `GOOGLE_MAPS_API_KEY` | Recommended | Google Maps API key (enables Maps, Places, Routes) |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Recommended | Frontend Google Maps key |
| `NEXT_PUBLIC_API_URL` | Yes | Backend URL (default: `http://localhost:8000`) |
| `CORS_ORIGINS` | Yes | Comma-separated allowed origins |
| `APP_ENV` | No | `development` or `production` |
| `OLLAMA_URL` | No | Ollama LLM endpoint (default: `http://localhost:11434`) |
| `LOCAL_LLM_ENABLED` | No | Enable local LLM fallback (`false` by default) |
| `CLERK_*` | No | Clerk SSO configuration (optional) |

See `.env.example` for the complete list.

---

## API Overview

Base URL: `/api/v1`

| Endpoint | Method | Description |
|---|---|---|
| `/health` | GET | Health check |
| `/auth/register` | POST | Register user |
| `/auth/login` | POST | Login, returns JWT |
| `/auth/me` | GET | Current user profile |
| `/locations` | GET | List locations (filters: category, building_id, floor_id, verification_status, source) |
| `/locations/search?q=` | GET | Search locations (same filters) |
| `/locations/nearby` | GET | Nearby locations |
| `/locations/nearest` | GET | Nearest locations with `distance_meters` |
| `/locations/capture` | POST | Field GPS capture (any authenticated user; always `FIELD_CAPTURED`) |
| `/locations/{id}/verify` | POST | Verify location (admin only) |
| `/buildings` | GET | List buildings |
| `/buildings/{id}/floors` | GET | Building floors |
| `/floors/{id}/rooms` | GET | Floor rooms |
| `/navigation/route` | POST | Outdoor route calculation |
| `/indoor/route` | POST | Indoor route (A*/Dijkstra) |
| `/indoor/multifloor-route` | POST | Multi-floor route |
| `/ai/chat` | POST | AI assistant chat |
| `/admin/stats` | GET | Admin statistics |

Full API documentation: `http://localhost:8000/docs`

---

## Project Structure

```
compus-navigation-with-maps-api/
├── backend/
│   ├── app/
│   │   ├── api/           # Route handlers
│   │   ├── core/          # Config, security, deps
│   │   ├── db/            # Database, seed
│   │   ├── middleware/     # Rate limiting
│   │   ├── models/        # SQLAlchemy models
│   │   ├── schemas/       # Pydantic schemas
│   │   ├── services/      # Business logic
│   │   └── main.py        # App entry point
│   ├── tests/             # API tests (conftest.py + test files)
│   ├── alembic/           # Migrations (versions/ contains migration files)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/           # Next.js pages
│   │   ├── components/    # React components
│   │   ├── hooks/         # Custom hooks
│   │   ├── lib/           # Utilities, API client
│   │   └── services/      # API services
│   └── package.json
├── mobile/                # Capacitor (Android)
├── docs/                  # Documentation
│   ├── architecture/      # Architecture docs
│   ├── field-data/        # Data collection strategy
│   ├── testing/           # Testing strategy
│   ├── security/          # Security baseline
│   └── development/       # Development rules + migration guide
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Documentation

| Document | Location |
|---|---|
| Architecture (current) | `docs/architecture/current-state.md` |
| Architecture (target) | `docs/architecture/target-architecture.md` |
| Data model plan | `docs/architecture/data-model-plan.md` |
| Geolocation strategy | `docs/field-data/geolocation-strategy.md` |
| Location data contract | `docs/field-data/location-data-contract.md` |
| Photo strategy | `docs/field-data/photo-strategy.md` |
| Field capture workflow | `docs/field-data/field-capture-workflow.md` |
| Testing strategy | `docs/testing/testing-strategy.md` |
| Security baseline | `docs/security/security-baseline.md` |
| Development rules | `docs/development/development-rules.md` |
| **Database migrations** | `docs/development/database-migrations.md` |
| API documentation | `docs/api.md` |
| Database schema | `docs/database.md` |
| SRS | `docs/SRS.md` |
| User manual | `docs/user-manual.md` |

---

## Testing

```bash
# Backend tests (all 15 tests)
cd backend && python3 -m pytest tests/ -v

# Backend tests (specific file)
cd backend && python3 -m pytest tests/test_api.py -v

# Frontend lint
cd frontend && bun run lint

# Frontend build (catches type errors)
cd frontend && bun run build

# Health check
curl http://localhost:8000/api/v1/health
```

---

## Important Notes

1. **No fake data** — All seed data is DEMO data marked for verification. Real campus GPS data must be collected on-site.
2. **Alembic migrations** — All schema changes must go through `alembic revision --autogenerate`. Never modify the database manually.
3. **Google Maps key** — Required for full map functionality. Without it, a mock SVG map is shown.
4. **Production secrets** — Never commit API keys, passwords, or JWT secrets.

---

## License

Private — Maharishi University of Information Technology (MUIT)
