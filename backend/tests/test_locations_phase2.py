"""Phase 2 tests: campus data foundation.

Covers coordinate validation, GPS accuracy rules, location CRUD, relational
search/filtering, nearest-location calculation with meter distances, the
capture-vs-verification workflow, building/location relationships, and the
Phase 2 migration schema.

All coordinates below are synthetic TEST data (clearly marked), never
presented as real campus measurements.
"""
import uuid

import pytest
from sqlalchemy import inspect

from tests.conftest import client, db_session, engine, TestingSessionLocal  # noqa: F401
from app.models.user import User, UserRole
from app.core.security import get_password_hash


def _unique(prefix: str) -> str:
    return f"{prefix} {uuid.uuid4().hex[:8]}"


@pytest.fixture(scope="session")
def admin_headers(client, TestingSessionLocal):
    """Create (once) and log in an ADMIN user for verification tests."""
    db = TestingSessionLocal()
    try:
        admin = db.query(User).filter(User.email == "phase2admin@muit.in").first()
        if admin is None:
            admin = User(
                name="Phase2 Admin",
                username="phase2admin",
                email="phase2admin@muit.in",
                password_hash=get_password_hash("admin1234phase2"),
                role=UserRole.ADMIN,
                is_active=True,
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()
    r = client.post("/api/v1/auth/login", json={
        "email": "phase2admin@muit.in", "password": "admin1234phase2",
    })
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def student_headers(client):
    """Log in a plain STUDENT user (capture allowed, verify forbidden)."""
    email = f"phase2student-{uuid.uuid4().hex[:6]}@muit.in"
    client.post("/api/v1/auth/register", json={
        "name": "Phase2 Student", "email": email,
        "password": "student1234phase2", "role": "STUDENT",
    })
    r = client.post("/api/v1/auth/login", json={"email": email, "password": "student1234phase2"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _make_location(client, headers, **overrides):
    payload = {
        "name": _unique("P2 Test Location"),
        "category": "LIBRARY",
        "latitude": 26.9303,
        "longitude": 80.9278,
    }
    payload.update(overrides)
    r = client.post("/api/v1/locations", json=payload, headers=headers)
    return r


# ---------------------------------------------------------------------------
# 1-4. Coordinate & accuracy validation
# ---------------------------------------------------------------------------

class TestCoordinateValidation:
    def test_invalid_latitude_rejected(self, client, admin_headers):
        r = _make_location(client, admin_headers, latitude=999)
        assert r.status_code == 422

    def test_invalid_longitude_rejected(self, client, admin_headers):
        r = _make_location(client, admin_headers, longitude=999)
        assert r.status_code == 422

    def test_negative_accuracy_rejected(self, client, admin_headers):
        r = _make_location(client, admin_headers, accuracy_meters=-5)
        assert r.status_code == 422

    def test_null_accuracy_accepted(self, client, admin_headers):
        """Unknown accuracy must be stored as NULL, never invented."""
        r = _make_location(client, admin_headers, accuracy_meters=None)
        assert r.status_code == 200
        assert r.json()["accuracy_meters"] is None

    def test_nearby_rejects_bad_coords(self, client):
        r = client.get("/api/v1/locations/nearby", params={"latitude": 999, "longitude": 0})
        assert r.status_code == 400


# ---------------------------------------------------------------------------
# 5-6. Creation & retrieval
# ---------------------------------------------------------------------------

class TestLocationCrud:
    def test_create_with_field_metadata(self, client, admin_headers):
        r = _make_location(
            client, admin_headers,
            accuracy_meters=4.8, altitude=123.0, source="GPS",
            category="GATE",
        )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["accuracy_meters"] == 4.8
        assert body["source"] == "GPS"
        assert body["category"] == "GATE"
        assert body["verification_status"] == "UNVERIFIED"

    def test_retrieve_location(self, client, admin_headers):
        created = _make_location(client, admin_headers).json()
        r = client.get(f"/api/v1/locations/{created['id']}")
        assert r.status_code == 200
        assert r.json()["name"] == created["name"]

    def test_retrieve_missing_returns_404(self, client):
        assert client.get("/api/v1/locations/99999999").status_code == 404


# ---------------------------------------------------------------------------
# 7-8. Search & filtering
# ---------------------------------------------------------------------------

class TestSearchAndFilter:
    def test_search_finds_created_location(self, client, admin_headers):
        name = _unique("P2 Searchable Canteen")
        _make_location(client, admin_headers, name=name, category="CANTEEN")
        r = client.get("/api/v1/locations/search", params={"q": name.split()[2]})
        assert r.status_code == 200
        assert any(l["name"] == name for l in r.json())

    def test_filter_by_verification_status(self, client, admin_headers):
        name = _unique("P2 Filter Target")
        _make_location(client, admin_headers, name=name)
        r = client.get("/api/v1/locations", params={"verification_status": "UNVERIFIED", "limit": 100})
        assert r.status_code == 200
        assert any(l["name"] == name for l in r.json())
        r2 = client.get("/api/v1/locations", params={"verification_status": "VERIFIED", "limit": 100})
        assert r2.status_code == 200
        assert all(l["name"] != name for l in r2.json())

    def test_filter_by_category_and_source(self, client, admin_headers):
        name = _unique("P2 ATM Booth")
        _make_location(client, admin_headers, name=name, category="ATM", source="GPS")
        r = client.get("/api/v1/locations", params={"category": "ATM", "source": "GPS", "limit": 100})
        assert r.status_code == 200
        assert any(l["name"] == name for l in r.json())

    def test_search_bad_verification_filter(self, client):
        r = client.get("/api/v1/locations/search", params={"q": "x", "verification_status": "BOGUS"})
        assert r.status_code == 400


# ---------------------------------------------------------------------------
# 9-10. Nearest-location calculation
# ---------------------------------------------------------------------------

class TestNearest:
    def test_nearest_sorted_with_meter_distances(self, client, admin_headers):
        base_lat, base_lng = 26.9300, 80.9270
        names = [_unique("P2 Near A"), _unique("P2 Near B"), _unique("P2 Near C")]
        offsets = [(0.0001, 0.0), (0.0005, 0.0), (0.0010, 0.0)]
        for name, (dlat, dlng) in zip(names, offsets):
            _make_location(client, admin_headers, name=name,
                           latitude=base_lat + dlat, longitude=base_lng + dlng)
        r = client.get("/api/v1/locations/nearest", params={
            "latitude": base_lat, "longitude": base_lng, "radius": 5000, "limit": 50,
        })
        assert r.status_code == 200
        got = {row["location"]["name"]: row["distance_meters"] for row in r.json()}
        assert all(n in got for n in names)
        assert got[names[0]] < got[names[1]] < got[names[2]]
        # ~11 m per 0.0001 deg latitude; nearest must be in that ballpark.
        assert 5 < got[names[0]] < 25
        assert all(d > 0 for d in got.values())

    def test_nearest_limit_respected(self, client):
        r = client.get("/api/v1/locations/nearest", params={
            "latitude": 26.93, "longitude": 80.927, "radius": 5000, "limit": 1,
        })
        assert r.status_code == 200
        assert len(r.json()) <= 1


# ---------------------------------------------------------------------------
# 11-12. Verification workflow
# ---------------------------------------------------------------------------

class TestVerificationWorkflow:
    def test_capture_enters_as_field_captured(self, client, student_headers):
        r = client.post("/api/v1/locations/capture", headers=student_headers, json={
            "name": _unique("P2 Captured Gate"),
            "category": "GATE",
            "latitude": 26.9310, "longitude": 80.9280,
            "accuracy_meters": 3.5, "source": "GPS",
        })
        assert r.status_code == 201, r.text
        body = r.json()
        assert body["verification_status"] == "FIELD_CAPTURED"
        assert body["verified_at"] is None
        assert body["verified_by"] is None

    def test_capture_rejects_verification_smuggling(self, client, student_headers):
        r = client.post("/api/v1/locations/capture", headers=student_headers, json={
            "name": _unique("P2 Sneaky"), "latitude": 26.9310, "longitude": 80.9280,
            "verification_status": "VERIFIED",
        })
        assert r.status_code == 422

    def test_update_cannot_silently_verify(self, client, admin_headers):
        created = _make_location(client, admin_headers).json()
        assert created["verification_status"] == "UNVERIFIED"
        r = client.put(f"/api/v1/locations/{created['id']}", headers=admin_headers, json={
            "verification_status": "VERIFIED",
        })
        assert r.status_code == 422
        assert client.get(f"/api/v1/locations/{created['id']}").json()["verification_status"] == "UNVERIFIED"

    def test_admin_verify_and_unverify(self, client, admin_headers):
        created = _make_location(client, admin_headers).json()
        r = client.post(f"/api/v1/locations/{created['id']}/verify", headers=admin_headers,
                        json={"verification_status": "VERIFIED"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["verification_status"] == "VERIFIED"
        assert body["verified_at"] is not None
        assert body["verified_by"] is not None
        r2 = client.post(f"/api/v1/locations/{created['id']}/verify", headers=admin_headers,
                         json={"verification_status": "UNVERIFIED"})
        assert r2.status_code == 200
        assert r2.json()["verification_status"] == "UNVERIFIED"
        assert r2.json()["verified_at"] is None

    def test_non_admin_cannot_verify(self, client, student_headers, admin_headers):
        created = _make_location(client, admin_headers).json()
        r = client.post(f"/api/v1/locations/{created['id']}/verify", headers=student_headers,
                        json={"verification_status": "VERIFIED"})
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# 13. Building/location relationship
# ---------------------------------------------------------------------------

class TestRelationships:
    def test_location_links_to_building(self, client, admin_headers, TestingSessionLocal):
        from app.models.building import Building
        db = TestingSessionLocal()
        try:
            code = f"P2B-{uuid.uuid4().hex[:6].upper()}"
            b = Building(name="P2 Test Building", code=code, latitude=26.93, longitude=80.927)
            db.add(b)
            db.commit()
            db.refresh(b)
            bid = b.id
        finally:
            db.close()
        name = _unique("P2 Linked Office")
        r = _make_location(client, admin_headers, name=name, building_id=bid, category="OFFICE")
        assert r.status_code == 200, r.text
        assert r.json()["building_id"] == bid
        r2 = client.get("/api/v1/locations", params={"building_id": bid})
        assert any(l["name"] == name for l in r2.json())

    def test_unknown_building_rejected(self, client, admin_headers):
        assert _make_location(client, admin_headers, building_id=99999999).status_code == 400


# ---------------------------------------------------------------------------
# 14. Migration schema
# ---------------------------------------------------------------------------

class TestPhase2Schema:
    def test_phase2_columns_exist(self, engine):
        cols = {c["name"] for c in inspect(engine).get_columns("locations")}
        for expected in ("floor_id", "accuracy_meters", "altitude", "source",
                         "captured_at", "verification_status", "verified_at", "verified_by"):
            assert expected in cols, f"missing locations.{expected}"

    def test_phase2_unique_constraints_exist(self, engine):
        insp = inspect(engine)
        rooms_uq = {" ".join(sorted(fk["column_names"])) for fk in insp.get_unique_constraints("rooms")}
        floors_uq = {" ".join(sorted(fk["column_names"])) for fk in insp.get_unique_constraints("floors")}
        assert "building_id room_number" in rooms_uq
        assert "building_id floor_number" in floors_uq
