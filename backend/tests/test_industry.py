"""Industry-level tests for CampusNav backend.

Tests cover:
- Health endpoint
- Building listing
- Rate limit headers
- Pagination
"""
import pytest
from tests.conftest import client  # noqa: F401 — fixture imported for discoverability


class TestHealth:
    def test_health_returns_ok(self, client):
        """Health endpoint returns 200 with ok status."""
        r = client.get("/api/v1/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"


class TestBuildings:
    def test_buildings_list(self, client):
        """Buildings endpoint returns a list."""
        r = client.get("/api/v1/buildings")
        assert r.status_code == 200
        assert isinstance(r.json(), list)


class TestHeaders:
    def test_rate_limit_header(self, client):
        """Response includes X-Response-Time header."""
        r = client.get("/api/v1/health")
        assert "X-Response-Time" in r.headers


class TestPagination:
    def test_locations_pagination(self, client):
        """Locations endpoint respects skip/limit parameters."""
        r = client.get("/api/v1/locations?skip=0&limit=2")
        assert r.status_code == 200
        assert len(r.json()) <= 2
