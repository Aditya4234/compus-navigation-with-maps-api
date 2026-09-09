from fastapi.testclient import TestClient
from app.main import app
client = TestClient(app)

def test_health():
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

def test_buildings_list():
    r = client.get("/api/v1/buildings")
    assert r.status_code == 200
    assert isinstance(r.json(), list)

def test_rate_limit_header():
    r = client.get("/api/v1/health")
    assert "X-Response-Time" in r.headers

def test_pagination():
    r = client.get("/api/v1/locations?skip=0&limit=2")
    assert r.status_code == 200
    assert len(r.json()) <= 2
