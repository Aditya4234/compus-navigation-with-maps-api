# Testing Strategy — CampusNav AI

> Phase 0 — Testing plan for the complete system. Currently only minimal API tests exist.

---

## Testing Levels

### 1. Unit Tests

**Scope**: Individual functions and components in isolation.

**Backend**:
- `maps_service.py`: Haversine distance calculation, format_distance, format_duration
- `indoor_service.py`: A*, Dijkstra, euclidean heuristic, graph building
- `ai_agent.py`: Intent detection, token parsing, room resolution
- `security.py`: Password hashing, JWT creation/verification
- `config.py`: Settings validation, property calculations

**Frontend**:
- `lib/utils.ts`: Utility functions
- `lib/api.ts`: API URL construction, token handling
- Service functions: Request formatting, response parsing

**Command**:
```bash
cd backend && python3 -m pytest tests/unit/ -v
```

---

### 2. Integration Tests

**Scope**: Component interactions within the backend.

| Test Area | What to Test |
|---|---|
| Database ↔ Models | ORM queries, relationships, cascades |
| Auth Flow | Register → Login → Token → Protected endpoint |
| Location CRUD | Create → Read → Update → Delete → Search |
| Navigation | Route calculation → History save |
| Indoor Routing | Graph build → Path finding → Multi-floor |
| AI Agent | Query → Intent → Tool execution → Response |

**Command**:
```bash
cd backend && python3 -m pytest tests/integration/ -v
```

---

### 3. API Tests

**Scope**: FastAPI endpoint validation.

Currently implemented (`tests/test_api.py`):
1. `test_register_and_login` — Auth flow
2. `test_locations_search` — Search endpoint
3. `test_navigation_route` — Route calculation
4. `test_invalid_coordinates` — Validation
5. `test_clerk_session_requires_config` — Clerk integration
6. `test_clerk_webhook_syncs_user` — Webhook sync

**Additional tests needed**:
- Building CRUD endpoints
- Room CRUD endpoints
- Department CRUD endpoints
- Indoor routing endpoints
- AI chat endpoint
- Admin stats endpoints
- Error handling (404, 422, 500)
- Authentication (expired token, invalid token, missing token)
- Authorization (STUDENT cannot access ADMIN endpoints)
- Rate limiting behavior

**Command**:
```bash
cd backend && python3 -m pytest tests/test_api.py -v
```

---

### 4. Geospatial Tests

**Scope**: Location and distance calculations.

| Test | Description |
|---|---|
| Haversine accuracy | Compare with known distances |
| Coordinate validation | Reject invalid lat/lng ranges |
| Nearby query | Returns correct locations within radius |
| Distance sorting | Results ordered by distance |
| Boundary cases | Points at campus edge |
| Indoor coordinates | Canvas mapping accuracy |

---

### 5. RAG Tests (Future)

**Scope**: AI knowledge retrieval accuracy.

| Test | Description |
|---|---|
| Retrieval accuracy | Correct documents returned for query |
| Citation correctness | Sources match retrieved documents |
| Hallucination check | No invented facts in responses |
| Intent detection | Correct intent classification |
| Response quality | Answers are helpful and concise |
| Edge cases | Unknown queries handled gracefully |

---

### 6. Frontend Tests (Future)

**Scope**: React component and page testing.

| Test | Description |
|---|---|
| Component rendering | Pages render without errors |
| User interactions | Click, search, filter work |
| API integration | Mock API responses handled correctly |
| Map rendering | CampusMap loads with/without API key |
| Auth flow | Login/register forms work |
| Mobile responsive | Layout works on small screens |

---

### 7. End-to-End Tests (Future)

**Scope**: Complete user workflows.

| Scenario | Steps |
|---|---|
| Search location | Open app → Search "library" → View result → See on map |
| Get directions | Open app → Select origin → Select destination → View route |
| Indoor navigation | Enter building → Select floor → Navigate to room |
| AI assistant | Open AI → Ask "Where is CSE dept?" → Get answer → View on map |
| Admin flow | Login as admin → Add building → Add room → Verify on map |

---

## Test Data Strategy

### Current

- SQLite test database (`backend/tests/test.db`)
- Seed data created per test run
- Test users with known credentials

### Target

- Separate test database (PostgreSQL for integration tests)
- Factory pattern for test data
- Fixtures for common scenarios
- Mock external services (Google Maps, Ollama)

---

## Test Commands

```bash
# Backend unit + integration tests
cd backend && python3 -m pytest tests/ -v

# Backend with coverage
cd backend && python3 -m pytest tests/ --cov=app --cov-report=html

# Frontend lint
cd frontend && npm run lint

# Frontend build (catches type errors)
cd frontend && npm run build

# All tests (CI)
cd backend && python3 -m pytest tests/test_api.py -v && cd ../frontend && npm run build
```

---

## Quality Gates

Before any merge to main:

- [ ] All existing tests pass
- [ ] No new lint errors
- [ ] No TypeScript type errors
- [ ] Backend starts without errors
- [ ] Frontend builds successfully
- [ ] Health endpoint returns 200

---

## What is NOT Implemented Yet

- [ ] Unit test suite
- [ ] Integration test suite
- [ ] Geospatial tests
- [ ] Frontend component tests
- [ ] E2E tests (Playwright/Cypress)
- [ ] Test coverage reporting
- [ ] Test data factories
- [ ] Mock external services
- [ ] Performance tests
- [ ] Load tests
