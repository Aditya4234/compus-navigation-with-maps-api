# Development Rules — CampusNav AI

> Phase 0 — Engineering standards for the project.

---

## Git Conventions

### Commit Messages

Use conventional commit format:

```
<type>(<scope>): <description>

[optional body]
```

**Types**:
| Type | When to Use |
|---|---|
| `feat` | New feature |
| `fix` | Bug fix |
| `refactor` | Code restructure without behavior change |
| `docs` | Documentation only |
| `test` | Adding or updating tests |
| `chore` | Build, CI, dependency updates |
| `style` | Formatting, no code change |
| `perf` | Performance improvement |

**Examples**:
```
feat(navigation): add multi-floor route support
fix(auth): handle expired JWT tokens gracefully
docs(api): update endpoint documentation
test(locations): add nearby places test
chore(deps): update FastAPI to 0.110.0
```

### Branch Naming

```
feat/indoor-navigation
fix/cors-configuration
docs/architecture-update
```

---

## Code Standards

### Python (Backend)

- **Style**: PEP 8
- **Formatter**: Suggested — `ruff format` or `black`
- **Linter**: Suggested — `ruff` or `flake8`
- **Type hints**: Use on function signatures
- **Docstrings**: Use on public functions and classes
- **Max line length**: 120 characters

```python
# Good
def get_route(
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
    travel_mode: TravelMode = TravelMode.WALK,
) -> dict:
    """Calculate route between two GPS coordinates."""
    ...

# Bad
def get_route(origin_lat,origin_lng,dest_lat,dest_lng,travel_mode=TravelMode.WALK):
    ...
```

### TypeScript (Frontend)

- **Style**: ESLint + Prettier (if configured)
- **Strict mode**: Enabled in `tsconfig.json`
- **Naming**: camelCase for variables/functions, PascalCase for components/classes
- **Exports**: Prefer named exports
- **Imports**: Use path aliases (`@/components/...`)

```typescript
// Good
interface LocationProps {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
}

export function LocationCard({ id, name, latitude, longitude }: LocationProps) {
  return <div>...</div>;
}
```

---

## Architecture Rules

### Module Organization

```
backend/app/
├── api/          # Route handlers (thin, delegate to services)
├── core/         # Configuration, security, dependencies
├── db/           # Database setup, migrations, seed
├── middleware/    # Request middleware
├── models/       # SQLAlchemy models
├── schemas/      # Pydantic request/response schemas
├── services/     # Business logic
└── main.py       # App factory
```

**Rule**: Route handlers in `api/` should be thin. Business logic belongs in `services/`.

### Frontend Organization

```
frontend/src/
├── app/          # Next.js pages (App Router)
├── components/   # React components
├── hooks/        # Custom React hooks
├── lib/          # Utilities, API client, config
└── services/     # API service functions
```

**Rule**: Components should be small and focused. Extract reusable pieces to `components/`.

---

## API Design Rules

### Response Format

All API responses follow this structure:

```json
{
  "success": true,
  "data": { ... },
  "detail": "optional message"
}
```

Error responses:

```json
{
  "success": false,
  "detail": "Error description",
  "errors": [...]
}
```

### HTTP Status Codes

| Code | Usage |
|---|---|
| 200 | Success |
| 201 | Created |
| 400 | Bad request / validation error |
| 401 | Unauthorized (missing/invalid token) |
| 403 | Forbidden (insufficient permissions) |
| 404 | Resource not found |
| 409 | Conflict (duplicate) |
| 422 | Validation error |
| 429 | Rate limit exceeded |
| 500 | Internal server error |

### API Versioning

All endpoints are under `/api/v1/`. Future breaking changes will use `/api/v2/`.

---

## Database Rules

### Migrations

- Use Alembic for schema changes
- Never modify production database directly
- Test migrations on local SQLite before PostgreSQL
- Include both up and down migrations

### Naming

- Tables: snake_case, plural (`buildings`, `navigation_nodes`)
- Columns: snake_case (`building_id`, `floor_number`)
- Indexes: `idx_{table}_{column}` (`idx_buildings_code`)
- Foreign keys: `fk_{table}_{reference}`

### Data Safety

- Never hardcode production data in migrations
- Seed data is for development only
- Use environment variables for configuration
- Mark demo/test data clearly

---

## Testing Rules

### Test Coverage

- New features must include tests
- Bug fixes must include a regression test
- Target: 80%+ coverage for business logic

### Test Naming

```python
def test_search_locations_returns_matching_results():
    ...

def test_invalid_coordinates_returns_400():
    ...
```

### Test Isolation

- Each test must be independent
- Use test database (not production)
- Clean up after tests
- No shared state between tests

---

## Documentation Rules

### Code Documentation

- Public functions: docstring with purpose, parameters, return value
- Complex algorithms: inline comments explaining logic
- API endpoints: document in `docs/api.md` or inline

### Architecture Decisions

- Record significant decisions in `docs/architecture/`
- Include rationale for technology choices
- Document trade-offs

---

## Security Rules

- Never commit secrets (API keys, passwords, tokens)
- Use environment variables for all configuration
- Validate all user input
- Use parameterized queries (SQLAlchemy ORM)
- Apply least-privilege principle
- Log security-relevant events
- Review dependencies for vulnerabilities

---

## Code Review Checklist

Before merging:

- [ ] Code follows style guidelines
- [ ] Tests pass
- [ ] No lint errors
- [ ] No type errors
- [ ] Documentation updated if needed
- [ ] No secrets or hardcoded values
- [ ] Error handling is appropriate
- [ ] Security considerations addressed
- [ ] Performance implications considered
