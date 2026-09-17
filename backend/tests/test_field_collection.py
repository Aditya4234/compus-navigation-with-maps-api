"""Phase 3 tests: field collection (capture + photos + review workflow).

All coordinates and images below are synthetic TEST data, never presented
as real campus measurements.
"""
import base64
import io
import uuid

import pytest

from tests.conftest import (  # noqa: F401
    client, db_session, engine, TestingSessionLocal, auth_headers,
)
from app.core import config as config_module
from app.models.user import User, UserRole
from app.core.security import get_password_hash

# 1x1 px PNG (valid magic bytes + decodable).
PNG_1X1 = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)
JPEG_MIN = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00" + b"\x00" * 64
GIF_89A = b"GIF89a" + b"\x00" * 32
TEXT_FILE = b"this is definitely not an image"


def _unique(prefix: str) -> str:
    return f"{prefix} {uuid.uuid4().hex[:8]}"


@pytest.fixture(scope="session")
def field_admin_headers(client, TestingSessionLocal):
    db = TestingSessionLocal()
    try:
        admin = db.query(User).filter(User.email == "phase3admin@muit.in").first()
        if admin is None:
            admin = User(
                name="Phase3 Admin", username="phase3admin",
                email="phase3admin@muit.in",
                password_hash=get_password_hash("admin1234phase3"),
                role=UserRole.ADMIN, is_active=True,
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()
    r = client.post("/api/v1/auth/login", json={
        "email": "phase3admin@muit.in", "password": "admin1234phase3"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def field_student_headers(client):
    email = f"phase3student-{uuid.uuid4().hex[:6]}@muit.in"
    client.post("/api/v1/auth/register", json={
        "name": "Phase3 Student", "email": email,
        "password": "student1234phase3", "role": "STUDENT"})
    r = client.post("/api/v1/auth/login", json={"email": email, "password": "student1234phase3"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def captured_location(client, field_student_headers):
    """A FIELD_CAPTURED location with synthetic test coordinates."""
    r = client.post("/api/v1/locations/capture", headers=field_student_headers, json={
        "name": _unique("P3 Field Gate"),
        "category": "GATE",
        "latitude": 26.9350, "longitude": 80.9300,
        "accuracy_meters": 4.2, "source": "GPS",
    })
    assert r.status_code == 201, r.text
    return r.json()


def _upload(client, headers, location_id, payload: bytes = PNG_1X1,
            filename: str = "gate.png", ctype: str = "image/png", **form):
    return client.post(
        "/api/v1/location-photos/upload",
        headers=headers,
        data={"location_id": str(location_id), **form},
        files={"file": (filename, io.BytesIO(payload), ctype)},
    )


class TestCaptureValidation:
    def test_capture_bad_payload_rejected(self, client, field_student_headers):
        r = client.post("/api/v1/locations/capture", headers=field_student_headers, json={
            "name": "Bad", "latitude": 999, "longitude": 0})
        assert r.status_code == 422

    def test_capture_requires_auth(self, client):
        r = client.post("/api/v1/locations/capture", json={
            "name": "NoAuth", "latitude": 26.93, "longitude": 80.92})
        assert r.status_code in (401, 403)

    def test_capture_cannot_self_verify(self, client, field_student_headers):
        r = client.post("/api/v1/locations/capture", headers=field_student_headers, json={
            "name": _unique("P3 Sneaky"), "latitude": 26.93, "longitude": 80.92,
            "verification_status": "VERIFIED"})
        assert r.status_code == 422


class TestCaptureState:
    def test_field_captured_state_and_attribution(self, client, field_student_headers):
        r = client.post("/api/v1/locations/capture", headers=field_student_headers, json={
            "name": _unique("P3 Attributed"), "latitude": 26.9311, "longitude": 80.9281,
            "source": "GPS"})
        assert r.status_code == 201
        body = r.json()
        assert body["verification_status"] == "FIELD_CAPTURED"
        assert body["source"] == "GPS"
        assert body["captured_by"] is not None
        assert body["verified_at"] is None

    def test_mine_filter(self, client, field_student_headers, captured_location):
        me = client.get("/api/v1/auth/me", headers=field_student_headers).json()
        r = client.get("/api/v1/locations", params={
            "captured_by": me["id"], "verification_status": "FIELD_CAPTURED", "limit": 100})
        assert r.status_code == 200
        assert any(l["id"] == captured_location["id"] for l in r.json())


class TestReviewerEdits:
    def test_metadata_edit_preserves_status(self, client, field_admin_headers, captured_location):
        new_name = _unique("P3 Corrected Name")
        r = client.put(f"/api/v1/locations/{captured_location['id']}",
                       headers=field_admin_headers,
                       json={"name": new_name, "description": "Reviewer-corrected description"})
        assert r.status_code == 200, r.text
        assert r.json()["name"] == new_name
        assert r.json()["verification_status"] == "FIELD_CAPTURED"
        assert r.json()["verified_at"] is None

    def test_verification_transition(self, client, field_admin_headers, field_student_headers):
        r = client.post("/api/v1/locations/capture", headers=field_student_headers, json={
            "name": _unique("P3 ToVerify"), "latitude": 26.9320, "longitude": 80.9290})
        lid = r.json()["id"]
        for status in ("REVIEWED", "VERIFIED"):
            rv = client.post(f"/api/v1/locations/{lid}/verify", headers=field_admin_headers,
                             json={"verification_status": status})
            assert rv.status_code == 200
            assert rv.json()["verification_status"] == status
        assert client.post(f"/api/v1/locations/{lid}/verify", headers=field_student_headers,
                           json={"verification_status": "UNVERIFIED"}).status_code == 403


class TestPhotoUpload:
    def test_upload_and_relationship(self, client, field_student_headers, captured_location):
        r = _upload(client, field_student_headers, captured_location["id"],
                    latitude="26.9350", accuracy_meters="4.2", description="gate from south")
        assert r.status_code == 201, r.text
        body = r.json()
        assert body["location_id"] == captured_location["id"]
        assert body["content_type"] == "image/png"
        assert body["size_bytes"] == len(PNG_1X1)
        assert body["verification_status"] == "UNVERIFIED"
        assert "stored_filename" not in body  # never leak storage internals
        lst = client.get("/api/v1/location-photos",
                         params={"location_id": captured_location["id"]},
                         headers=field_student_headers)
        assert lst.status_code == 200
        assert any(p["id"] == body["id"] for p in lst.json())

    def test_upload_requires_auth(self, client, captured_location):
        assert _upload(client, {}, captured_location["id"]).status_code in (401, 403)

    def test_upload_unknown_location(self, client, field_student_headers):
        assert _upload(client, field_student_headers, 99999999).status_code == 404

    def test_invalid_file_type_rejected(self, client, field_student_headers, captured_location):
        r = _upload(client, field_student_headers, captured_location["id"],
                    payload=TEXT_FILE, filename="notes.txt", ctype="text/plain")
        assert r.status_code == 400
        r2 = _upload(client, field_student_headers, captured_location["id"],
                     payload=GIF_89A, filename="anim.gif", ctype="image/gif")
        assert r2.status_code == 400

    def test_declared_type_not_trusted(self, client, field_student_headers, captured_location):
        """Bytes saying PNG with a JPEG content-type are stored as sniffed PNG."""
        r = _upload(client, field_student_headers, captured_location["id"],
                    payload=PNG_1X1, filename="evil.jpg", ctype="image/jpeg")
        assert r.status_code == 201
        assert r.json()["content_type"] == "image/png"

    def test_empty_file_rejected(self, client, field_student_headers, captured_location):
        assert _upload(client, field_student_headers, captured_location["id"],
                       payload=b"").status_code == 400

    def test_oversized_upload_rejected(self, client, field_student_headers, captured_location, monkeypatch):
        monkeypatch.setattr(config_module.settings, "PHOTO_MAX_BYTES", 64)
        r = _upload(client, field_student_headers, captured_location["id"],
                    payload=PNG_1X1 + b"\x00" * 200)
        assert r.status_code == 413

    def test_bad_photo_metadata_rejected(self, client, field_student_headers, captured_location):
        r = _upload(client, field_student_headers, captured_location["id"],
                    accuracy_meters="-3", direction_degrees="400")
        assert r.status_code == 422

    def test_duplicate_uploads_stay_distinct(self, client, field_student_headers, captured_location):
        a = _upload(client, field_student_headers, captured_location["id"], payload=JPEG_MIN,
                    filename="a.jpg", ctype="image/jpeg").json()
        b = _upload(client, field_student_headers, captured_location["id"], payload=JPEG_MIN,
                    filename="a.jpg", ctype="image/jpeg").json()
        assert a["id"] != b["id"]
        # Both files retrievable -> no overwrite on retry-style duplicates.
        for pid in (a["id"], b["id"]):
            f = client.get(f"/api/v1/location-photos/{pid}/file", headers=field_student_headers)
            assert f.status_code == 200
            assert f.headers["content-type"] == "image/jpeg"


class TestPhotoAccess:
    def test_file_requires_auth(self, client, field_student_headers, captured_location):
        pid = _upload(client, field_student_headers, captured_location["id"]).json()["id"]
        assert client.get(f"/api/v1/location-photos/{pid}/file").status_code in (401, 403)
        ok = client.get(f"/api/v1/location-photos/{pid}/file", headers=field_student_headers)
        assert ok.status_code == 200
        assert ok.content == PNG_1X1

    def test_delete_authorization(self, client, field_student_headers, field_admin_headers,
                                  captured_location):
        pid = _upload(client, field_student_headers, captured_location["id"]).json()["id"]
        # A different non-admin user cannot delete.
        other_email = f"phase3other-{uuid.uuid4().hex[:6]}@muit.in"
        client.post("/api/v1/auth/register", json={
            "name": "Other", "email": other_email,
            "password": "other1234phase3", "role": "STUDENT"})
        other = client.post("/api/v1/auth/login", json={
            "email": other_email, "password": "other1234phase3"}).json()["access_token"]
        assert client.delete(f"/api/v1/location-photos/{pid}",
                             headers={"Authorization": f"Bearer {other}"}).status_code == 403
        # Uploader can delete; file is gone afterwards.
        assert client.delete(f"/api/v1/location-photos/{pid}",
                             headers=field_student_headers).status_code == 200
        assert client.get(f"/api/v1/location-photos/{pid}/file",
                          headers=field_student_headers).status_code == 404

    def test_photo_verify_admin_only(self, client, field_student_headers, field_admin_headers,
                                     captured_location):
        pid = _upload(client, field_student_headers, captured_location["id"]).json()["id"]
        assert client.post(f"/api/v1/location-photos/{pid}/verify",
                           headers=field_student_headers,
                           json={"verification_status": "VERIFIED"}).status_code == 403
        ok = client.post(f"/api/v1/location-photos/{pid}/verify",
                         headers=field_admin_headers,
                         json={"verification_status": "VERIFIED"})
        assert ok.status_code == 200
        assert ok.json()["verification_status"] == "VERIFIED"


class TestPhase3Schema:
    def test_photo_table_and_captured_by(self, engine):
        from sqlalchemy import inspect as sa_inspect
        insp = sa_inspect(engine)
        assert "location_photos" in insp.get_table_names()
        loc_cols = {c["name"] for c in insp.get_columns("locations")}
        assert "captured_by" in loc_cols
        photo_cols = {c["name"] for c in insp.get_columns("location_photos")}
        for expected in ("stored_filename", "content_type", "size_bytes", "uploaded_by",
                         "verification_status", "captured_at", "accuracy_meters"):
            assert expected in photo_cols
