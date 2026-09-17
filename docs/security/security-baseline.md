# Security Baseline — CampusNav AI

> Phase 0 — Security measures currently in place and future requirements.

---

## Current Security Measures

### Environment Variables

| Variable | Purpose | Status |
|---|---|---|
| `JWT_SECRET_KEY` | JWT signing secret | Configured (weak default in dev) |
| `DATABASE_URL` | Database connection | Configured |
| `GOOGLE_MAPS_API_KEY` | Maps API access | Configured (demo key in dev) |
| `CORS_ORIGINS` | Allowed origins | Configured |
| `CLERK_SECRET_KEY` | Clerk SSO | Optional |

**Status**: `.env` is gitignored. `.env.example` contains variable names only.

### Authentication

- **JWT HS256**: Tokens signed with `JWT_SECRET_KEY`
- **Password hashing**: bcrypt via passlib
- **Token expiry**: 24 hours (configurable)
- **Email domain validation**: `@muit.in`, `@muit.ac.in` (configurable)

### Authorization

- **RBAC roles**: STUDENT, FACULTY, STAFF, VISITOR, ADMIN
- **Admin-only endpoints**: `/admin/*`, `POST/PUT/DELETE /locations`
- **Active user check**: `is_active` flag on User model
- **Dependency injection**: `get_current_user`, `require_admin` in `core/deps.py`

### API Security

- **CORS**: Configurable origins (not wildcard in production)
- **Rate limiting**: Per-IP, configurable RPM (default 120)
- **Request ID**: UUID per request for tracing
- **Input validation**: Pydantic models on all endpoints
- **Error handling**: Generic error messages in production (no stack traces)

### Frontend Security

- **CSP headers**: Content-Security-Policy configured in `next.config.ts`
- **HSTS**: Strict-Transport-Security enabled
- **X-Frame-Options**: SAMEORIGIN
- **X-Content-Type-Options**: nosniff
- **Referrer-Policy**: strict-origin-when-cross-origin
- **Permissions-Policy**: geolocation=(self), camera=(), microphone=()
- **COOP/COEP**: Cross-Origin-Opener-Policy, Cross-Origin-Resource-Policy

### Production Validation

`config.py` `validate_secrets()` checks:
- JWT_SECRET_KEY is not a weak default
- JWT_SECRET_KEY is at least 32 characters
- GOOGLE_MAPS_API_KEY is not a demo key

---

## Security Requirements (Future)

### Authentication

| Requirement | Priority | Status |
|---|---|---|
| Refresh tokens | High | Not implemented |
| Token revocation | High | Not implemented |
| Password strength validation | Medium | Not implemented |
| Account lockout after failed attempts | Medium | Not implemented |
| Two-factor authentication | Low | Not implemented |
| Session management | Medium | Not implemented |

### Authorization

| Requirement | Priority | Status |
|---|---|---|
| Role-based access control | High | Implemented |
| Resource-level ownership checks | Medium | Partial |
| API scope/permission system | Low | Not implemented |

### Data Protection

| Requirement | Priority | Status |
|---|---|---|
| Secrets not in code | High | Compliant |
| .env gitignored | High | Compliant |
| No secrets in logs | High | Needs review |
| HTTPS in production | High | Configured (HSTS) |
| Data encryption at rest | Medium | Not implemented |
| PII handling policy | Medium | Not documented |

### API Security

| Requirement | Priority | Status |
|---|---|---|
| Rate limiting | High | Implemented |
| Input validation | High | Implemented (Pydantic) |
| SQL injection prevention | High | Compliant (SQLAlchemy ORM) |
| XSS prevention | High | Compliant (React + CSP) |
| CSRF protection | Medium | Partial (SameSite cookies) |
| Request size limits | Medium | Not configured |
| API versioning | Medium | Implemented (/api/v1) |

### File Upload Security (Phase 3 — field photos)

| Requirement | Priority | Status |
|---|---|---|
| File type validation | High | Implemented (magic-byte sniffing; declared type untrusted) |
| File size limits | High | Implemented (8 MB server cap → 413; client pre-check) |
| Malware scanning | Medium | Not implemented |
| Storage outside webroot | High | Implemented (`backend/storage/`, served only via authenticated endpoint) |
| Image-only restriction | High | Implemented (JPEG/PNG/WebP) |
| Server-generated filenames | High | Implemented (client names kept as sanitized display metadata only) |
| Auth on upload/serve/delete | High | Implemented (upload/list/file: authenticated; verify: admin; delete: uploader-or-admin) |

### Database Security

| Requirement | Priority | Status |
|---|---|---|
| Parameterized queries | High | Compliant (SQLAlchemy) |
| Database user least privilege | Medium | Compliant (single user dev) |
| Connection pooling | Medium | Configured (pool_pre_ping) |
| Backup strategy | High | Not implemented |
| Migration history | Medium | Alembic configured, not actively used |

### Logging & Monitoring

| Requirement | Priority | Status |
|---|---|---|
| Request logging | High | Implemented (request ID) |
| Error logging | High | Implemented (logger.exception) |
| No secrets in logs | High | Needs audit |
| Audit trail for admin actions | Medium | Not implemented |
| Security event alerting | Low | Not implemented |

---

## Known Security Considerations

1. **Dev JWT secret**: Default `JWT_SECRET_KEY` is weak — `validate_secrets()` blocks this in production
2. **Demo Google Maps key**: Falls back to Haversine — no billing risk
3. **SQLite in dev**: No authentication on SQLite file — acceptable for local dev only
4. **Clerk integration**: Optional; when disabled, local JWT is sole auth mechanism
5. **Rate limiting**: Per-IP only; no per-user rate limiting yet
6. **Seed data passwords**: Demo passwords (`admin123`, `student123`) — acceptable for dev only
7. **CORS**: Configurable; ensure production only allows production domain

---

## Security Checklist for Production

Before deploying to production:

- [ ] Set strong `JWT_SECRET_KEY` (32+ characters, random)
- [ ] Set real `GOOGLE_MAPS_API_KEY` with domain restrictions
- [ ] Set `APP_ENV=production`
- [ ] Configure `CORS_ORIGINS` for production domain only
- [ ] Enable HTTPS (TLS termination at load balancer)
- [ ] Remove demo users or change passwords
- [ ] Review and audit all API endpoints
- [ ] Set up database backups
- [ ] Configure log aggregation
- [ ] Review CSP headers for production domains
- [ ] Enable Clerk or configure production auth
- [ ] Set up monitoring and alerting
