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
    r = client.post("/api/v1/auth/register", json={"name": "Test User", "email": "testuser@example.com", "password": "test123", "role": "STUDENT"})
    assert r.status_code in [200, 400]  # 400 if already exists
    r2 = client.post("/api/v1/auth/login", json={"email": "testuser@example.com", "password": "test123"})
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
