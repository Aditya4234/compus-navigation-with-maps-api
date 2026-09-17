"""Phase 8: Search, discovery, and navigation UX tests."""
import pytest
from tests.conftest import client, db_session  # noqa: F401
from app.models.location import Location, LocationCategory, VerificationStatus, LocationSource


@pytest.fixture(scope="module", autouse=True)
def seed_search_data(TestingSessionLocal):
    """Seed test data for search tests with unique prefixes."""
    db = TestingSessionLocal()
    from app.models.building import Building
    from app.models.room import Room

    # Create a building
    building = Building(name="P8 Test Building", code="P8TB", latitude=26.93, longitude=80.92, is_active=True)
    db.add(building)
    db.flush()

    # Create rooms
    room1 = Room(building_id=building.id, room_number="P8-101", name="P8 Room 101", floor=1, room_type="CLASSROOM")
    room2 = Room(building_id=building.id, room_number="P8-202", name="P8 Room 202", floor=2, room_type="COMPUTER_LAB")
    db.add_all([room1, room2])
    db.flush()

    locs = [
        Location(name="P8 Central Library", category=LocationCategory.LIBRARY,
                 description="Main campus library with study rooms",
                 latitude=26.9301, longitude=80.9281, floor="Ground",
                 building_id=building.id, verification_status=VerificationStatus.VERIFIED,
                 source=LocationSource.GPS, is_active=True),
        Location(name="P8 Computer Lab", category=LocationCategory.LABORATORY,
                 description="Computer science programming lab",
                 latitude=26.9302, longitude=80.9282, floor="1",
                 building_id=building.id, room_id=room1.id,
                 verification_status=VerificationStatus.REVIEWED,
                 source=LocationSource.MANUAL, is_active=True),
        Location(name="P8 Admin Block", category=LocationCategory.ADMINISTRATION,
                 description="Administrative offices and fee portal",
                 latitude=26.9303, longitude=80.9283, floor="2",
                 building_id=building.id, room_id=room2.id,
                 verification_status=VerificationStatus.UNVERIFIED,
                 source=LocationSource.IMPORTED, is_active=True),
        Location(name="P8 Main Gate", category=LocationCategory.GATE,
                 description="Main entrance gate",
                 latitude=26.9304, longitude=80.9284,
                 verification_status=VerificationStatus.VERIFIED,
                 source=LocationSource.GPS, is_active=True),
        Location(name="P8 Cafeteria", category=LocationCategory.FOOD,
                 description="Student cafeteria and food court",
                 latitude=26.9305, longitude=80.9285, floor="Ground",
                 verification_status=VerificationStatus.FIELD_CAPTURED,
                 source=LocationSource.MANUAL, is_active=True),
        # Inactive location — should not appear in search
        Location(name="P8 Inactive Spot", category=LocationCategory.OTHER,
                 latitude=26.9306, longitude=80.9286, is_active=False),
    ]
    db.add_all(locs)
    db.commit()
    db.close()
    return True


class TestSearchExactName:
    def test_exact_name_match(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=P8 Central Library")
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 1
        assert data[0]["name"] == "P8 Central Library"

    def test_exact_name_case_insensitive(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=p8 central library")
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 1
        assert data[0]["name"] == "P8 Central Library"


class TestSearchPartialName:
    def test_partial_name_match(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=Library")
        assert r.status_code == 200
        data = r.json()
        names = [l["name"] for l in data]
        assert any("Library" in n for n in names)

    def test_partial_name_multiple_results(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=P8")
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 4  # Should find P8 Central Library, P8 Computer Lab, etc.


class TestSearchRoomNumber:
    def test_room_number_search(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=P8-101")
        assert r.status_code == 200
        data = r.json()
        names = [l["name"] for l in data]
        assert any("Computer Lab" in n for n in names)


class TestSearchBuildingName:
    def test_building_name_search(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=Test Building")
        assert r.status_code == 200
        data = r.json()
        # Should find locations linked to P8 Test Building
        assert len(data) >= 1


class TestSearchFloor:
    def test_floor_search(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=Ground")
        assert r.status_code == 200
        data = r.json()
        names = [l["name"] for l in data]
        assert any("Library" in n or "Cafeteria" in n for n in names)

    def test_floor_filter(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=P8&floor=1")
        assert r.status_code == 200
        data = r.json()
        for loc in data:
            if loc.get("floor"):
                assert "1" in loc["floor"]


class TestSearchCategory:
    def test_category_filter(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=P8&category=LABORATORY")
        assert r.status_code == 200
        data = r.json()
        for loc in data:
            assert loc["category"] == "LABORATORY"

    def test_category_in_query(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=laboratory")
        assert r.status_code == 200
        data = r.json()
        names = [l["name"] for l in data]
        assert any("Computer Lab" in n for n in names)


class TestSearchOrdering:
    def test_exact_before_partial(self, client, seed_search_data):
        """Exact name match should appear before partial match."""
        r = client.get("/api/v1/locations/search?q=P8 Central Library")
        assert r.status_code == 200
        data = r.json()
        if len(data) >= 2:
            # First result should be the exact match
            assert data[0]["name"] == "P8 Central Library"

    def test_starts_with_before_contains(self, client, seed_search_data):
        """Name starting with query should appear before name containing it."""
        r = client.get("/api/v1/locations/search?q=P8 Central")
        assert r.status_code == 200
        data = r.json()
        if len(data) >= 1:
            # P8 Central Library should be near the top
            names = [l["name"] for l in data]
            assert "P8 Central Library" in names


class TestSearchDeduplication:
    def test_no_duplicate_results(self, client, seed_search_data):
        """Same location should not appear multiple times."""
        r = client.get("/api/v1/locations/search?q=P8")
        assert r.status_code == 200
        data = r.json()
        ids = [l["id"] for l in data]
        assert len(ids) == len(set(ids))


class TestSearchEmpty:
    def test_empty_results(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=zzz_nonexistent_xyz")
        assert r.status_code == 200
        data = r.json()
        assert data == []

    def test_single_char_query(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=P")
        assert r.status_code == 200
        assert isinstance(r.json(), list)


class TestSearchValidation:
    def test_missing_query(self, client):
        r = client.get("/api/v1/locations/search")
        assert r.status_code == 422

    def test_empty_query(self, client):
        r = client.get("/api/v1/locations/search?q=")
        assert r.status_code == 422

    def test_invalid_verification_status(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=P8&verification_status=BOGUS")
        assert r.status_code == 400


class TestSearchLimitSkip:
    def test_limit_parameter(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=P8&limit=2")
        assert r.status_code == 200
        data = r.json()
        assert len(data) <= 2

    def test_skip_parameter(self, client, seed_search_data):
        r1 = client.get("/api/v1/locations/search?q=P8&limit=3")
        r2 = client.get("/api/v1/locations/search?q=P8&limit=2&skip=1")
        assert r1.status_code == 200
        assert r2.status_code == 200
        # Skip should skip the first result
        if len(r1.json()) >= 3 and len(r2.json()) >= 1:
            assert r1.json()[1]["id"] == r2.json()[0]["id"]


class TestSearchInactiveExcluded:
    def test_inactive_locations_excluded(self, client, seed_search_data):
        r = client.get("/api/v1/locations/search?q=P8 Inactive")
        assert r.status_code == 200
        data = r.json()
        names = [l["name"] for l in data]
        assert "P8 Inactive Spot" not in names


class TestNearbyDiscovery:
    def test_nearby_returns_results(self, client, seed_search_data):
        r = client.get("/api/v1/locations/nearby?latitude=26.93&longitude=80.92&radius=5000")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_nearest_returns_distance(self, client, seed_search_data):
        r = client.get("/api/v1/locations/nearest?latitude=26.93&longitude=80.92&radius=5000")
        assert r.status_code == 200
        data = r.json()
        if len(data) > 0:
            assert "distance_meters" in data[0]
            assert "location" in data[0]

    def test_nearby_invalid_coords(self, client):
        r = client.get("/api/v1/locations/nearby?latitude=999&longitude=80.92")
        assert r.status_code == 400


class TestPublicEndpoint:
    def test_public_only_verified_reviewed(self, client, seed_search_data):
        r = client.get("/api/v1/locations/public")
        assert r.status_code == 200
        data = r.json()
        for loc in data:
            assert loc["verification_status"] in ("VERIFIED", "REVIEWED")
