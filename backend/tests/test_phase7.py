"""Phase 7: Data quality, provenance, and public map filtering tests."""
import pytest
from tests.conftest import client, db_session  # noqa: F401
from app.models.location import Location, VerificationStatus, LocationSource
from app.models.indoor import NavigationNode, NodeType


@pytest.fixture(scope="module", autouse=True)
def seed_quality_data(TestingSessionLocal):
    """Seed test data for quality audit tests."""
    db = TestingSessionLocal()

    loc_v = Location(
        name="P7 Verified Test Location", category="BUILDING",
        latitude=27.0100, longitude=81.0100,
        source=LocationSource.GPS, verification_status=VerificationStatus.VERIFIED,
        accuracy_meters=5.0, is_active=True,
    )
    loc_u = Location(
        name="P7 Demo Test Location", category="LABORATORY",
        latitude=27.0101, longitude=81.0101,
        source=LocationSource.MANUAL, verification_status=VerificationStatus.UNVERIFIED,
        is_active=True,
    )
    loc_bad = Location(
        name="P7 Bad Coordinates Location", category="OTHER",
        latitude=0.0, longitude=0.0,
        source=LocationSource.MANUAL, verification_status=VerificationStatus.UNVERIFIED,
        is_active=True,
    )
    loc_acc = Location(
        name="P7 Negative Accuracy Location", category="OTHER",
        latitude=27.0102, longitude=81.0102,
        source=LocationSource.MANUAL, verification_status=VerificationStatus.UNVERIFIED,
        accuracy_meters=None, is_active=True,
    )
    loc_dupe = Location(
        name="P7 Verified Test Location", category="DEPARTMENT",
        latitude=27.0110, longitude=81.0110,
        source=LocationSource.GPS, verification_status=VerificationStatus.REVIEWED,
        is_active=True,
    )
    loc_near = Location(
        name="P7 Nearby Test Location", category="BUILDING",
        latitude=27.01001, longitude=81.01001,
        source=LocationSource.MANUAL, verification_status=VerificationStatus.UNVERIFIED,
        is_active=True,
    )
    db.add_all([loc_v, loc_u, loc_bad, loc_acc, loc_dupe, loc_near])

    n1 = NavigationNode(latitude=27.0100, longitude=81.0100, x=0, y=0,
                        node_type=NodeType.OTHER, name="P7 Test Node V", is_active=True)
    n2 = NavigationNode(latitude=27.0101, longitude=81.0101, x=10, y=10,
                        node_type=NodeType.OTHER, name="P7 Test Node V2", is_active=True)
    db.add_all([n1, n2])
    db.flush()

    from app.models.indoor import NavigationEdge
    e1 = NavigationEdge(from_node_id=n1.id, to_node_id=n2.id, distance=10.0, is_active=True)
    db.add(e1)
    db.commit()
    db.close()
    return True


class TestDataQualityService:
    def test_audit_runs(self, db_session):
        from app.services.data_quality import run_data_quality_audit
        report = run_data_quality_audit(db_session)
        assert report.stats["total_locations"] > 0

    def test_zero_coordinates_detected(self, db_session):
        from app.services.data_quality import run_data_quality_audit
        report = run_data_quality_audit(db_session)
        zero_errors = [e for e in report.errors if "zero coordinates" in e]
        assert len(zero_errors) >= 1

    def test_negative_accuracy_detected(self, db_session):
        from app.services.data_quality import validate_accuracy, DataQualityReport
        from app.models.location import Location
        # Test the validator directly with a mock location
        loc = Location(id=999, name="Test", latitude=0, longitude=0)
        loc.accuracy_meters = -5.0  # bypass CHECK for testing
        report = DataQualityReport()
        validate_accuracy(loc, report)
        assert len(report.errors) >= 1

    def test_name_duplicates_detected(self, db_session):
        from app.services.data_quality import find_name_duplicates
        dupes = find_name_duplicates(db_session)
        assert len(dupes) >= 1

    def test_spatial_duplicates_detected(self, db_session):
        from app.services.data_quality import find_duplicates
        pairs = find_duplicates(db_session)
        assert len(pairs) >= 1

    def test_verified_count(self, db_session):
        from app.services.data_quality import run_data_quality_audit
        report = run_data_quality_audit(db_session)
        assert report.stats["verified"] >= 1

    def test_unverified_count(self, db_session):
        from app.services.data_quality import run_data_quality_audit
        report = run_data_quality_audit(db_session)
        assert report.stats["unverified"] >= 1


class TestPublicMapFiltering:
    def test_public_endpoint_excludes_unverified(self, client, seed_quality_data):
        resp = client.get("/api/v1/locations/public")
        assert resp.status_code == 200
        data = resp.json()
        for loc in data:
            assert loc["verification_status"] in ("VERIFIED", "REVIEWED")

    def test_public_endpoint_includes_verified(self, client, seed_quality_data):
        resp = client.get("/api/v1/locations/public")
        data = resp.json()
        names = [l["name"] for l in data]
        assert "P7 Verified Test Location" in names

    def test_public_endpoint_excludes_demo(self, client, seed_quality_data):
        resp = client.get("/api/v1/locations/public")
        data = resp.json()
        names = [l["name"] for l in data]
        assert "P7 Demo Test Location" not in names

    def test_full_list_still_returns_all(self, client, seed_quality_data):
        resp = client.get("/api/v1/locations")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) > 0


class TestAdminQualityDashboard:
    def test_dashboard_requires_admin(self, client, seed_quality_data):
        resp = client.get("/api/v1/admin/quality-dashboard")
        assert resp.status_code in (401, 403)

    def test_dashboard_with_admin(self, client, seed_quality_data):
        client.post("/api/v1/auth/register", json={
            "name": "Quality Admin", "email": "qualityadmin@muit.in",
            "password": "test1234", "role": "ADMIN",
        })
        r = client.post("/api/v1/auth/login", json={
            "email": "qualityadmin@muit.in", "password": "test1234",
        })
        if r.status_code == 200:
            token = r.json()["access_token"]
            resp = client.get("/api/v1/admin/quality-dashboard",
                              headers={"Authorization": f"Bearer {token}"})
            assert resp.status_code == 200
            data = resp.json()
            assert "locations" in data
            assert "graph" in data
            assert "duplicate_pairs" in data


class TestVerificationAuthorization:
    def test_verify_requires_admin(self, client, seed_quality_data):
        client.post("/api/v1/auth/register", json={
            "name": "Student Verify", "email": "studentverify@muit.in",
            "password": "test1234", "role": "STUDENT",
        })
        r = client.post("/api/v1/auth/login", json={
            "email": "studentverify@muit.in", "password": "test1234",
        })
        if r.status_code == 200:
            token = r.json()["access_token"]
            resp = client.post("/api/v1/locations/1/verify",
                              json={"verification_status": "VERIFIED"},
                              headers={"Authorization": f"Bearer {token}"})
            assert resp.status_code == 403

    def test_capture_requires_auth(self, client, seed_quality_data):
        resp = client.post("/api/v1/locations/capture", json={
            "name": "Unauth Capture", "latitude": 26.93, "longitude": 80.92,
        })
        assert resp.status_code == 401


class TestGraphValidation:
    def test_graph_validate_passes(self, db_session):
        from app.services.graph_validator import validate_graph
        result = validate_graph(db_session)
        assert result.ok

    def test_graph_stats_present(self, db_session):
        from app.services.graph_validator import validate_graph
        result = validate_graph(db_session)
        assert result.stats["nodes"] > 0
        assert result.stats["edges"] > 0
        assert result.stats["components"] == 1
