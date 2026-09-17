# Target Architecture — CampusNav AI

> Phase 0 Proposal — This describes the **future** target state. Nothing here is implemented yet.

---

## High-Level Architecture

```
User (Web / Mobile)
  │
  ├── Next.js Frontend (TypeScript, Tailwind CSS, MapLibre/Google Maps)
  │     ├── Campus Map (interactive, indoor/outdoor toggle)
  │     ├── Search (location, building, person)
  │     ├── Navigation (route planner, step-by-step directions)
  │     ├── AI Assistant (chat interface)
  │     ├── Admin Dashboard (location management, photo upload)
  │     └── PWA / Capacitor (mobile)
  │
  ├── FastAPI Backend (Python)
  │     ├── Authentication (JWT + optional Clerk/SSO)
  │     ├── Campus Locations API (CRUD, search, nearby)
  │     ├── Navigation API (outdoor via Google Maps, indoor via graph)
  │     ├── Indoor Routing (A*, Dijkstra, multi-floor, accessible)
  │     ├── AI / RAG Engine (intent detection, knowledge retrieval)
  │     ├── Photo Management (upload, metadata, verification)
  │     ├── Admin API (stats, analytics, management)
  │     └── Health / Monitoring
  │
  ├── PostgreSQL + PostGIS
  │     ├── Structured campus data (buildings, rooms, departments)
  │     ├── Geospatial queries (ST_Distance, ST_DWithin, bounding box)
  │     ├── Indoor navigation graph (nodes, edges, floor transitions)
  │     └── User data, auth, history
  │
  ├── Vector Store (pgvector or dedicated)
  │     ├── Campus document embeddings
  │     ├── Location description embeddings
  │     └── RAG retrieval layer
  │
  └── External Services
        ├── Google Maps Platform (Maps JS, Routes, Places)
        ├── Ollama / OpenAI (LLM for AI assistant)
        └── Clerk (optional SSO)
```

---

## Component Breakdown

### 1. Authentication & Authorization

**Status**: Partially implemented (JWT + Clerk stub)

**Target**:
- JWT HS256 with refresh tokens
- Role-based access: STUDENT, FACULTY, STAFF, VISITOR, ADMIN
- Optional Clerk SSO for institutional login
- Email domain validation (`@muit.in`)
- Rate limiting per user/IP
- Session management

### 2. Campus Locations API

**Status**: Implemented (CRUD + search + nearby)

**Target**:
- Full CRUD with validation
- Category-based filtering (BUILDING, DEPARTMENT, CLASSROOM, LABORATORY, LIBRARY, etc.)
- Text search with fuzzy matching
- Nearby places via PostGIS `ST_DWithin`
- Pagination and sorting
- Photo attachments per location
- Admin verification workflow

### 3. Navigation — Outdoor

**Status**: Implemented (Google Routes + Haversine fallback)

**Target**:
- Primary: Google Routes API (walking, driving, cycling, transit)
- Fallback: Haversine + speed estimation
- Integration with campus map for polyline rendering
- Turn-by-turn directions
- Real-time GPS tracking on mobile

### 4. Navigation — Indoor

**Status**: Implemented (A*, Dijkstra, multi-floor, combined)

**Target**:
- Graph-based indoor routing (nodes + edges)
- Floor transitions via stairs/elevators/ramps
- Accessible routing (wheelchair-friendly paths)
- Multi-building routing with outdoor segments
- Integration with indoor floor plans (SVG/JSON)
- Real-time position on indoor map

### 5. AI / RAG Assistant

**Status**: Rule-based AI agent with local LLM stub

**Target**:
- Intent detection (search, navigate, timetable, exam, person)
- Campus knowledge retrieval via RAG
- Vector embeddings for campus documents
- Context-aware responses with location data
- Multi-turn conversation support
- Local LLM (Ollama) + cloud LLM fallback
- Citation of sources

### 6. Photo Management

**Status**: Not implemented

**Target**:
- Photo upload per location/building
- GPS metadata extraction from EXIF
- Direction/orientation metadata
- Verification workflow (admin approval)
- Image storage (local filesystem or cloud)
- Photo gallery per location

### 7. Admin Dashboard

**Status**: Partially implemented (CRUD + stats)

**Target**:
- Full building/room/department management
- Map-based coordinate picker
- Indoor floor plan editor
- Photo upload and verification
- User management
- Analytics and usage statistics
- Seed data management

### 8. Mobile / PWA

**Status**: Capacitor scaffold exists

**Target**:
- PWA with offline support
- Capacitor Android build
- GPS-based current location
- Turn-by-turn navigation
- Push notifications (future)

---

## Deployment Architecture

### Development
```
Local machine
├── SQLite (backend/app/campusnav.db)
├── Uvicorn (localhost:8000)
└── Next.js dev (localhost:3000)
```

### Staging / Docker
```
Docker Compose
├── PostgreSQL 15 (port 5432)
├── Ollama (port 11434)
├── FastAPI backend (port 8000)
└── Next.js frontend (port 3000)
```

### Production
```
Cloud Deployment
├── Frontend: Vercel / Netlify
├── Backend: Railway / Render / Fly.io
├── Database: Managed PostgreSQL + PostGIS
├── Vector Store: pgvector extension
├── Storage: S3 / Cloudflare R2 (photos)
└── CDN: Cloudflare
```

---

## Technology Stack Summary

| Layer | Technology | Status |
|---|---|---|
| Frontend | Next.js 16, TypeScript, Tailwind CSS | Implemented |
| Mobile | Capacitor (Android) | Scaffold exists |
| Backend | FastAPI, Python 3.12 | Implemented |
| ORM | SQLAlchemy 2.0 | Implemented |
| Migrations | Alembic | Configured, not actively used |
| Auth | JWT + Clerk (optional) | Partially implemented |
| Maps | Google Maps Platform | Implemented (with fallback) |
| Indoor Routing | A*, Dijkstra | Implemented |
| Database | SQLite (dev) / PostgreSQL (Docker) | Configured |
| Geospatial | PostGIS (planned) / Haversine (current) | Haversine current |
| Vector Store | pgvector (planned) | Not implemented |
| AI / LLM | Ollama (local) / OpenAI (future) | Stub exists |
| Testing | pytest, ESLint | Minimal |
| CI/CD | GitHub Actions | Implemented |
| Containerization | Docker Compose | Implemented |

---

## Phase Roadmap (Summary)

| Phase | Focus | Status |
|---|---|---|
| 0 | Discovery, audit, baseline | **This document** |
| 1 | Development foundation (migrations, testing, env) | Not started |
| 2 | Real campus data collection & verification | Not started |
| 3 | Map integration (MapLibre/Google Maps hybrid) | Not started |
| 4 | Indoor navigation refinement | Not started |
| 5 | AI / RAG campus assistant | Not started |
| 6 | Photo collection & management | Not started |
| 7 | Admin dashboard enhancement | Not started |
| 8 | Mobile PWA + Capacitor | Not started |
| 9 | Production deployment | Not started |
| 10 | Polish, optimization, launch | Not started |

---

## Key Design Principles

1. **Real data only** — No fake GPS coordinates, building names, or distances in production
2. **Verified sources** — Every campus location must be GPS-verified and photo-documented
3. **Geospatial for locations** — Use PostGIS for spatial queries, not RAG
4. **RAG for knowledge** — Use vector search for semantic questions ("What services are in this building?")
5. **Fallback resilience** — Every external service (Google Maps, LLM) must have a fallback
6. **Privacy by design** — Person locations are opt-in (`is_public`), photos require consent
7. **Modular architecture** — Each feature is independently testable and deployable
