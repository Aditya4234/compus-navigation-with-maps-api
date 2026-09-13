import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.db.database import Base, get_db
from app.main import app

SQLALCHEMY_DATABASE_URL = "sqlite:///./test.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base.metadata.create_all(bind=engine)

def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)

def test_register_and_login():
    r = client.post("/api/v1/auth/register", json={"name": "Test User", "email": "testuser@muit.in", "password": "test1234", "role": "STUDENT"})
    assert r.status_code in [200, 400]  # 400 if already exists
    r2 = client.post("/api/v1/auth/login", json={"email": "testuser@muit.in", "password": "test1234"})
    assert r2.status_code == 200
    data = r2.json()
    assert "access_token" in data
    return data["access_token"]

def test_locations_search():
    token = test_register_and_login()
    # need admin to create location but search works without auth
    r = client.get("/api/v1/locations/search?q=library")
    # no data yet in test db, but should return list
    assert r.status_code == 200
    assert isinstance(r.json(), list)

def test_navigation_route():
    payload = {
        "origin": {"latitude": 28.6139, "longitude": 77.2090},
        "destination": {"latitude": 28.6135, "longitude": 77.2085},
        "travel_mode": "WALK"
    }
    r = client.post("/api/v1/navigation/route", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["success"] == True
    assert "distance_meters" in data

def test_invalid_coordinates():
    payload = {
        "origin": {"latitude": 999, "longitude": 77.2090},
        "destination": {"latitude": 28.6135, "longitude": 77.2085},
        "travel_mode": "WALK"
    }
    r = client.post("/api/v1/navigation/route", json=payload)
    assert r.status_code == 400

def test_clerk_session_requires_config():
    # Clerk is not configured in the test env -> bridge must refuse, not trust client input.
    r = client.post("/api/v1/auth/clerk/session", json={"token": "not-a-clerk-token"})
    assert r.status_code == 400

def test_clerk_webhook_syncs_user():
    payload = {
        "type": "user.created",
        "data": {
            "id": "user_2test_clerk_sync_123",
            "email_addresses": [{"email_address": "riya.sharma@muit.in"}],
            "first_name": "Riya",
            "last_name": "Sharma",
            "image_url": "https://img.clerk.com/avatar.png",
            "public_metadata": {"role": "STUDENT", "student_id": "MUIT-2026-045"},
        },
    }
    # Dev mode (no CLERK_WEBHOOK_SECRET) accepts unsigned webhooks.
    r = client.post("/api/v1/auth/clerk/webhook", json=payload)
    assert r.status_code == 200
    assert r.json()["received"] == "user.created"

    db = TestingSessionLocal()
    try:
        from app.models.user import User
        user = db.query(User).filter(User.clerk_user_id == "user_2test_clerk_sync_123").first()
        assert user is not None
        assert user.email == "riya.sharma@muit.in"
        assert user.role.value == "STUDENT"
        assert user.student_id == "MUIT-2026-045"
    finally:
        db.close()
