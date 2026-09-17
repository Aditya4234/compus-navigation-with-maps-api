"""Core API tests for CampusNav backend.

Tests cover:
- Authentication (register, login)
- Location search
- Navigation route calculation
- Coordinate validation
- Clerk integration (session + webhook)
"""
import pytest
from tests.conftest import client, db_session  # noqa: F401 — fixtures imported for discoverability


# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------

class TestAuthentication:
    def test_register_and_login(self, client):
        """Register a new user and login successfully."""
        r = client.post("/api/v1/auth/register", json={
            "name": "Auth Test User",
            "email": "authtest@muit.in",
            "password": "test1234",
            "role": "STUDENT",
        })
        assert r.status_code in [200, 400]  # 400 if already exists

        r2 = client.post("/api/v1/auth/login", json={
            "email": "authtest@muit.in",
            "password": "test1234",
        })
        assert r2.status_code == 200
        data = r2.json()
        assert "access_token" in data
        assert len(data["access_token"]) > 0

    def test_login_invalid_credentials(self, client):
        """Login with wrong password returns 400 or 401."""
        r = client.post("/api/v1/auth/login", json={
            "email": "nonexistent@muit.in",
            "password": "wrongpassword",
        })
        assert r.status_code in [400, 401]


# ---------------------------------------------------------------------------
# Locations
# ---------------------------------------------------------------------------

class TestLocations:
    def test_locations_search_returns_list(self, client):
        """Search endpoint returns a list (empty or populated)."""
        r = client.get("/api/v1/locations/search?q=library")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_locations_search_empty_query(self, client):
        """Search with empty query returns 422 validation error."""
        r = client.get("/api/v1/locations/search?q=")
        assert r.status_code == 422

    def test_locations_list(self, client):
        """List locations endpoint returns a list."""
        r = client.get("/api/v1/locations")
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ---------------------------------------------------------------------------
# Navigation
# ---------------------------------------------------------------------------

class TestNavigation:
    def test_navigation_route_valid_coords(self, client):
        """Route calculation with valid coordinates returns distance."""
        payload = {
            "origin": {"latitude": 28.6139, "longitude": 77.2090},
            "destination": {"latitude": 28.6135, "longitude": 77.2085},
            "travel_mode": "WALK",
        }
        r = client.post("/api/v1/navigation/route", json=payload)
        assert r.status_code == 200
        data = r.json()
        assert data["success"] is True
        assert "distance_meters" in data

    def test_navigation_route_invalid_coords(self, client):
        """Route with out-of-range coordinates returns 400."""
        payload = {
            "origin": {"latitude": 999, "longitude": 77.2090},
            "destination": {"latitude": 28.6135, "longitude": 77.2085},
            "travel_mode": "WALK",
        }
        r = client.post("/api/v1/navigation/route", json=payload)
        assert r.status_code == 400


# ---------------------------------------------------------------------------
# Clerk Integration
# ---------------------------------------------------------------------------

class TestClerk:
    def test_clerk_session_requires_config(self, client):
        """Clerk session endpoint refuses when Clerk is not configured."""
        r = client.post("/api/v1/auth/clerk/session", json={"token": "not-a-clerk-token"})
        assert r.status_code == 400

    def test_clerk_webhook_syncs_user(self, client):
        """Clerk webhook creates user from webhook payload."""
        payload = {
            "type": "user.created",
            "data": {
                "id": "user_2test_clerk_sync_456",
                "email_addresses": [{"email_address": "clerk.user@muit.in"}],
                "first_name": "Clerk",
                "last_name": "TestUser",
                "image_url": "https://img.clerk.com/avatar.png",
                "public_metadata": {"role": "STUDENT", "student_id": "MUIT-2026-999"},
            },
        }
        r = client.post("/api/v1/auth/clerk/webhook", json=payload)
        assert r.status_code == 200
        assert r.json()["received"] == "user.created"


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

class TestHealth:
    def test_health_endpoint(self, client):
        """Health check returns ok status."""
        r = client.get("/api/v1/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

    def test_root_endpoint(self, client):
        """Root endpoint returns running message."""
        r = client.get("/")
        assert r.status_code == 200
        assert r.json()["version"] == "1.0.0"
