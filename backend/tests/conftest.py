"""Shared test fixtures for CampusNav backend tests.

Provides:
- Fresh SQLite test database per session (via Alembic or create_all)
- Database session fixture
- FastAPI TestClient fixture
- Authenticated test user fixtures

The test database schema is derived from the same SQLAlchemy models used by
the application, ensuring marker_color and all other columns exist.
"""
import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

# Override DATABASE_URL before importing app modules so settings picks it up
# We use a temporary file so the database is guaranteed fresh each test session.
_test_db_fd, _test_db_path = tempfile.mkstemp(suffix=".db")
os.environ["DATABASE_URL"] = f"sqlite:////{_test_db_path}"
os.environ["RATE_LIMIT_RPM"] = "10000"  # effectively disable rate limiting in tests

from app.db.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402


# ---------------------------------------------------------------------------
# Engine & Session
# ---------------------------------------------------------------------------

@pytest.fixture(scope="session")
def engine():
    """Create a fresh SQLite engine for the entire test session."""
    url = f"sqlite:////{_test_db_path}"
    eng = create_engine(url, connect_args={"check_same_thread": False})

    # Enable foreign key enforcement for SQLite
    @event.listens_for(eng, "connect")
    def _set_sqlite_pragma(dbapi_conn, _connection_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    # Create all tables from models (includes marker_color and every column)
    Base.metadata.create_all(bind=eng)
    yield eng
    eng.dispose()


@pytest.fixture(scope="session")
def TestingSessionLocal(engine):
    """Session factory bound to the test engine."""
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture()
def db_session(TestingSessionLocal):
    """Provide a clean transactional database session per test.

    Each test gets a session that is rolled back at the end, isolating
    test data between tests.
    """
    session = TestingSessionLocal()
    yield session
    session.rollback()
    session.close()


# ---------------------------------------------------------------------------
# API Client
# ---------------------------------------------------------------------------

@pytest.fixture(scope="session")
def client(engine, TestingSessionLocal):
    """Provide a FastAPI TestClient with the test database wired in."""

    def _override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Photo Storage Isolation
# ---------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def _isolated_photo_storage(tmp_path, monkeypatch):
    """Point photo storage at a per-test temp dir.

    Without this, upload tests write into the dev storage directory
    (PHOTO_STORAGE_DIR is relative to the backend cwd) while their rows live
    in the throwaway test DB — producing orphan files. Found in Phase 4.
    """
    from app.core.config import settings
    d = tmp_path / "location_photos"
    d.mkdir(exist_ok=True)
    monkeypatch.setattr(settings, "PHOTO_STORAGE_DIR", str(d))


@pytest.fixture(autouse=True)
def _clear_rate_limiter():
    """Reset the rate limiter between tests to avoid 429 errors."""
    from app.main import app as _app
    # Patch the rate limit middleware RPM to a very high value
    # The middleware is wrapped in Starlette's BaseHTTPMiddleware
    mw = _app.middleware_stack
    if mw is not None:
        # Walk the __call__ chain to find the RateLimitMiddleware
        obj = mw
        for _ in range(20):
            if hasattr(obj, 'dispatch') and hasattr(obj, 'hits'):
                obj.rpm = 10000
                obj.hits.clear()
                break
            if hasattr(obj, 'app'):
                obj = obj.app
            else:
                break


# ---------------------------------------------------------------------------
# Authentication Helpers
# ---------------------------------------------------------------------------

@pytest.fixture(scope="session")
def registered_user(client):
    """Register a test user and return login credentials."""
    payload = {
        "name": "Test User",
        "email": "testuser@muit.in",
        "password": "test1234",
        "role": "STUDENT",
    }
    client.post("/api/v1/auth/register", json=payload)
    return payload


@pytest.fixture(scope="session")
def auth_token(client, registered_user):
    """Login and return a JWT access token."""
    r = client.post("/api/v1/auth/login", json={
        "email": registered_user["email"],
        "password": registered_user["password"],
    })
    assert r.status_code == 200, f"Login failed: {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def auth_headers(auth_token):
    """Return authorization headers for authenticated requests."""
    return {"Authorization": f"Bearer {auth_token}"}
