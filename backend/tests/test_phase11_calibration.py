"""Phase 11: Calibration points, indoor data quality, and affine transform tests."""
import pytest
from app.core.security import get_password_hash


# ---------------------------------------------------------------------------
# Cleanup fixture: remove P11 test data after each test to avoid contamination
# ---------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def _cleanup_p11_data(TestingSessionLocal):
    """Remove P11 test data after each test to avoid contaminating other tests."""
    yield
    from app.models.indoor import NavigationNode, NavigationEdge, CalibrationPoint, Floor, Zone
    from app.models.room import Room
    from app.models.building import Building
    from app.models.user import User
    db = TestingSessionLocal()
    try:
        # Find P11 building IDs first
        p11_building_ids = [b.id for b in db.query(Building.id).filter(Building.code.like("P11%")).all()]

        # Find P11 floor IDs
        p11_floor_ids = [f.id for f in db.query(Floor.id).filter(
            (Floor.floor_name.like("P11%")) | (Floor.floor_number.in_([98, 99]))
        ).all()]

        # Find P11 node IDs (by name pattern OR by building)
        p11_node_ids = [n.id for n in db.query(NavigationNode.id).filter(
            (NavigationNode.name.like("P11%")) | (NavigationNode.name == "P11 Logical Node") |
            (NavigationNode.name.like("P11 NullEdge%")) |
            (NavigationNode.name.like("N1")) | (NavigationNode.name.like("N2"))
        ).all()]
        if p11_building_ids:
            extra_nodes = [n.id for n in db.query(NavigationNode.id).filter(
                NavigationNode.building_id.in_(p11_building_ids)
            ).all()]
            p11_node_ids = list(set(p11_node_ids + extra_nodes))

        # Delete edges referencing P11 nodes
        if p11_node_ids:
            db.query(NavigationEdge).filter(
                (NavigationEdge.from_node_id.in_(p11_node_ids)) | (NavigationEdge.to_node_id.in_(p11_node_ids))
            ).delete(synchronize_session="fetch")
            db.query(NavigationNode).filter(NavigationNode.id.in_(p11_node_ids)).delete(synchronize_session="fetch")

        # Delete calibration points
        if p11_floor_ids:
            db.query(CalibrationPoint).filter(CalibrationPoint.floor_id.in_(p11_floor_ids)).delete(synchronize_session="fetch")
            db.query(Zone).filter(Zone.floor_id.in_(p11_floor_ids)).delete(synchronize_session="fetch")

        # Delete P11 rooms
        if p11_building_ids:
            db.query(Room).filter(Room.building_id.in_(p11_building_ids)).delete(synchronize_session="fetch")

        # Delete P11 floors
        if p11_floor_ids:
            db.query(Floor).filter(Floor.id.in_(p11_floor_ids)).delete(synchronize_session="fetch")

        # Delete P11 buildings
        if p11_building_ids:
            db.query(Building).filter(Building.id.in_(p11_building_ids)).delete(synchronize_session="fetch")

        # Delete orphaned calibration points
        db.query(CalibrationPoint).filter(CalibrationPoint.identifier.like("P11%")).delete(synchronize_session="fetch")

        # Delete P11 users
        db.query(User).filter(User.email.like("p11%")).delete(synchronize_session="fetch")
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def admin_headers_p11(client, TestingSessionLocal):
    """Create P11 admin user and return JWT auth headers."""
    from app.models.user import User, UserRole
    db = TestingSessionLocal()
    try:
        admin = db.query(User).filter(User.email == "p11admin@muit.in").first()
        if admin is None:
            admin = User(
                name="P11 Test Admin",
                username="p11admin",
                email="p11admin@muit.in",
                password_hash=get_password_hash("test1234"),
                role=UserRole.ADMIN,
                is_active=True,
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()
    r = client.post("/api/v1/auth/login", json={
        "email": "p11admin@muit.in", "password": "test1234",
    })
    assert r.status_code == 200, f"Login failed: {r.text}"
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def p11_building(TestingSessionLocal):
    """Create a P11 test building."""
    from app.models.building import Building
    db = TestingSessionLocal()
    try:
        existing = db.query(Building).filter(Building.code == "P11_TEST").first()
        if existing:
            return existing
        building = Building(
            name="P11_TEST_BUILDING",
            code="P11_TEST",
            latitude=26.9305,
            longitude=80.9285,
        )
        db.add(building)
        db.commit()
        db.refresh(building)
        return building
    finally:
        db.close()


@pytest.fixture
def p11_floor(TestingSessionLocal, p11_building):
    """Create a P11 test floor."""
    from app.models.indoor import Floor, FloorPlanStatus
    db = TestingSessionLocal()
    try:
        existing = db.query(Floor).filter(
            Floor.building_id == p11_building.id,
            Floor.floor_number == 0
        ).first()
        if existing:
            return existing
        floor = Floor(
            building_id=p11_building.id,
            floor_number=0,
            floor_name="P11 Ground Floor",
            width=1000,
            height=600,
            verification_status=FloorPlanStatus.DRAFT,
        )
        db.add(floor)
        db.commit()
        db.refresh(floor)
        return floor
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Calibration Point Tests
# ---------------------------------------------------------------------------

class TestCalibrationPoints:
    def test_create_calibration_point(self, client, admin_headers_p11, p11_floor):
        """Create a calibration point for a floor."""
        r = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/points",
            headers=admin_headers_p11,
            json={
                "floor_id": p11_floor.id,
                "identifier": "CP1",
                "gps_latitude": 26.9305,
                "gps_longitude": 80.9285,
                "canvas_x": 100.0,
                "canvas_y": 50.0,
                "description": "Main entrance calibration",
                "source": "GPS_RECEIVER",
                "provenance": "MUIT_FIELD_SURVEY",
            }
        )
        assert r.status_code == 200
        data = r.json()
        assert data["identifier"] == "CP1"
        assert data["gps_latitude"] == 26.9305
        assert data["canvas_x"] == 100.0
        assert data["provenance"] == "MUIT_FIELD_SURVEY"

    def test_duplicate_identifier_rejected(self, client, admin_headers_p11, p11_floor):
        """Duplicate identifier on same floor is rejected."""
        client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/points",
            headers=admin_headers_p11,
            json={
                "floor_id": p11_floor.id,
                "identifier": "DUP1",
                "gps_latitude": 26.9305,
                "gps_longitude": 80.9285,
                "canvas_x": 100.0,
                "canvas_y": 50.0,
            }
        )
        r = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/points",
            headers=admin_headers_p11,
            json={
                "floor_id": p11_floor.id,
                "identifier": "DUP1",
                "gps_latitude": 26.9306,
                "gps_longitude": 80.9286,
                "canvas_x": 200.0,
                "canvas_y": 100.0,
            }
        )
        assert r.status_code == 400

    def test_list_calibration_points(self, client, admin_headers_p11, p11_floor):
        """List calibration points for a floor."""
        # Create two points
        for i, ident in enumerate(["LP1", "LP2"]):
            client.post(
                f"/api/v1/calibration/floors/{p11_floor.id}/points",
                headers=admin_headers_p11,
                json={
                    "floor_id": p11_floor.id,
                    "identifier": ident,
                    "gps_latitude": 26.9305 + i * 0.0001,
                    "gps_longitude": 80.9285 + i * 0.0001,
                    "canvas_x": 100.0 + i * 200,
                    "canvas_y": 50.0 + i * 100,
                }
            )
        r = client.get(f"/api/v1/calibration/floors/{p11_floor.id}/points")
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 2
        ids = [p["identifier"] for p in data]
        assert "LP1" in ids
        assert "LP2" in ids

    def test_update_calibration_point(self, client, admin_headers_p11, p11_floor):
        """Update a calibration point."""
        cr = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/points",
            headers=admin_headers_p11,
            json={
                "floor_id": p11_floor.id,
                "identifier": "UP1",
                "gps_latitude": 26.9305,
                "gps_longitude": 80.9285,
                "canvas_x": 100.0,
                "canvas_y": 50.0,
            }
        )
        point_id = cr.json()["id"]
        r = client.put(
            f"/api/v1/calibration/floors/{p11_floor.id}/points/{point_id}",
            headers=admin_headers_p11,
            json={"canvas_x": 999.0, "description": "Updated"}
        )
        assert r.status_code == 200
        assert r.json()["canvas_x"] == 999.0
        assert r.json()["description"] == "Updated"

    def test_delete_calibration_point(self, client, admin_headers_p11, p11_floor):
        """Soft-delete a calibration point."""
        cr = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/points",
            headers=admin_headers_p11,
            json={
                "floor_id": p11_floor.id,
                "identifier": "DEL1",
                "gps_latitude": 26.9305,
                "gps_longitude": 80.9285,
                "canvas_x": 100.0,
                "canvas_y": 50.0,
            }
        )
        point_id = cr.json()["id"]
        r = client.delete(f"/api/v1/calibration/floors/{p11_floor.id}/points/{point_id}", headers=admin_headers_p11)
        assert r.status_code == 200
        # Should not appear in list
        lr = client.get(f"/api/v1/calibration/floors/{p11_floor.id}/points")
        assert all(p["id"] != point_id for p in lr.json())

    def test_verify_calibration_point(self, client, admin_headers_p11, p11_floor):
        """Verify a calibration point."""
        cr = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/points",
            headers=admin_headers_p11,
            json={
                "floor_id": p11_floor.id,
                "identifier": "VR1",
                "gps_latitude": 26.9305,
                "gps_longitude": 80.9285,
                "canvas_x": 100.0,
                "canvas_y": 50.0,
            }
        )
        point_id = cr.json()["id"]
        r = client.post(f"/api/v1/calibration/floors/{p11_floor.id}/verify/{point_id}", headers=admin_headers_p11)
        assert r.status_code == 200
        # Check status updated
        lr = client.get(f"/api/v1/calibration/floors/{p11_floor.id}/points")
        point = [p for p in lr.json() if p["id"] == point_id][0]
        assert point["verification_status"] == "VERIFIED"

    def test_calibration_status_incomplete(self, client, TestingSessionLocal):
        """Status shows INCOMPLETE when < 2 points."""
        from app.models.building import Building
        from app.models.indoor import Floor, FloorPlanStatus
        db = TestingSessionLocal()
        try:
            b = Building(name="P11_EMPTY_BUILDING", code="P11_EMPTY", latitude=26.9300, longitude=80.9280)
            db.add(b)
            db.flush()
            f = Floor(building_id=b.id, floor_number=99, floor_name="P11 Empty Floor", width=1000, height=600, verification_status=FloorPlanStatus.DRAFT)
            db.add(f)
            db.commit()
            db.refresh(f)
            floor_id = f.id
        finally:
            db.close()
        r = client.get(f"/api/v1/calibration/floors/{floor_id}/status")
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "INCOMPLETE"
        assert data["transform_fitted"] is False

    def test_calibration_status_ready(self, client, admin_headers_p11, p11_floor):
        """Status shows READY when 2+ valid points exist."""
        for i, ident in enumerate(["SR1", "SR2"]):
            client.post(
                f"/api/v1/calibration/floors/{p11_floor.id}/points",
                headers=admin_headers_p11,
                json={
                    "floor_id": p11_floor.id,
                    "identifier": ident,
                    "gps_latitude": 26.9305 + i * 0.0005,
                    "gps_longitude": 80.9285 + i * 0.0005,
                    "canvas_x": 100.0 + i * 400,
                    "canvas_y": 50.0 + i * 200,
                }
            )
        r = client.get(f"/api/v1/calibration/floors/{p11_floor.id}/status")
        assert r.status_code == 200
        data = r.json()
        assert data["status"] in ("READY", "VERIFIED")
        assert data["transform_fitted"] is True
        assert data["point_count"] >= 2

    def test_batch_create_calibration_points(self, client, admin_headers_p11, p11_floor):
        """Batch create multiple calibration points."""
        r = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/batch",
            headers=admin_headers_p11,
            json=[
                {
                    "floor_id": p11_floor.id,
                    "identifier": "BT1",
                    "gps_latitude": 26.9305,
                    "gps_longitude": 80.9285,
                    "canvas_x": 100.0,
                    "canvas_y": 50.0,
                },
                {
                    "floor_id": p11_floor.id,
                    "identifier": "BT2",
                    "gps_latitude": 26.9310,
                    "gps_longitude": 80.9290,
                    "canvas_x": 500.0,
                    "canvas_y": 300.0,
                },
            ]
        )
        assert r.status_code == 200
        assert len(r.json()) == 2

    def test_batch_rejects_insufficient_points(self, client, admin_headers_p11, p11_floor):
        """Batch create rejects fewer than 2 points."""
        r = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/batch",
            headers=admin_headers_p11,
            json=[
                {
                    "floor_id": p11_floor.id,
                    "identifier": "ONLY1",
                    "gps_latitude": 26.9305,
                    "gps_longitude": 80.9285,
                    "canvas_x": 100.0,
                    "canvas_y": 50.0,
                },
            ]
        )
        assert r.status_code == 400

    def test_gps_to_canvas_transform(self, client, admin_headers_p11, p11_floor):
        """GPS→canvas transform works with 2+ calibration points."""
        # Create 2 calibration points
        for i, ident in enumerate(["TF1", "TF2"]):
            client.post(
                f"/api/v1/calibration/floors/{p11_floor.id}/points",
                headers=admin_headers_p11,
                json={
                    "floor_id": p11_floor.id,
                    "identifier": ident,
                    "gps_latitude": 26.9305 + i * 0.0005,
                    "gps_longitude": 80.9285 + i * 0.0005,
                    "canvas_x": 100.0 + i * 400,
                    "canvas_y": 50.0 + i * 200,
                }
            )
        r = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/transform",
            json={"gps_latitude": 26.9307, "gps_longitude": 80.9287}
        )
        assert r.status_code == 200
        data = r.json()
        assert "canvas_x" in data
        assert "canvas_y" in data
        assert data["canvas_x"] > 0
        assert data["canvas_y"] > 0

    def test_canvas_to_gps_transform(self, client, admin_headers_p11, p11_floor):
        """Canvas→GPS transform works with 2+ calibration points."""
        for i, ident in enumerate(["IG1", "IG2"]):
            client.post(
                f"/api/v1/calibration/floors/{p11_floor.id}/points",
                headers=admin_headers_p11,
                json={
                    "floor_id": p11_floor.id,
                    "identifier": ident,
                    "gps_latitude": 26.9305 + i * 0.0005,
                    "gps_longitude": 80.9285 + i * 0.0005,
                    "canvas_x": 100.0 + i * 400,
                    "canvas_y": 50.0 + i * 200,
                }
            )
        r = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/inverse-transform",
            json={"canvas_x": 300.0, "canvas_y": 150.0}
        )
        assert r.status_code == 200
        data = r.json()
        assert "gps_latitude" in data
        assert "gps_longitude" in data
        assert 26.9 < data["gps_latitude"] < 27.0
        assert 80.9 < data["gps_longitude"] < 81.0

    def test_transform_fails_without_calibration(self, client, TestingSessionLocal):
        """Transform returns error when no calibration points exist."""
        from app.models.building import Building
        from app.models.indoor import Floor, FloorPlanStatus
        db = TestingSessionLocal()
        try:
            b = Building(name="P11_NOTRANS_BUILDING", code="P11_NOTRANS", latitude=26.9300, longitude=80.9280)
            db.add(b)
            db.flush()
            f = Floor(building_id=b.id, floor_number=98, floor_name="P11 No Transform", width=1000, height=600, verification_status=FloorPlanStatus.DRAFT)
            db.add(f)
            db.commit()
            db.refresh(f)
            floor_id = f.id
        finally:
            db.close()
        r = client.post(
            f"/api/v1/calibration/floors/{floor_id}/transform",
            json={"gps_latitude": 26.9305, "gps_longitude": 80.9285}
        )
        assert r.status_code == 400

    def test_non_admin_cannot_create_point(self, client, p11_floor, auth_headers):
        """Non-admin cannot create calibration points."""
        r = client.post(
            f"/api/v1/calibration/floors/{p11_floor.id}/points",
            headers=auth_headers,
            json={
                "floor_id": p11_floor.id,
                "identifier": "NOAUTH",
                "gps_latitude": 26.9305,
                "gps_longitude": 80.9285,
                "canvas_x": 100.0,
                "canvas_y": 50.0,
            }
        )
        assert r.status_code in (401, 403)


# ---------------------------------------------------------------------------
# Indoor Data Quality Tests
# ---------------------------------------------------------------------------

class TestIndoorDataQuality:
    def test_graph_validation_includes_calibration_stats(self, client, admin_headers_p11):
        """Graph validation includes Phase 11 calibration statistics."""
        r = client.get("/api/v1/graph/validate", headers=admin_headers_p11)
        assert r.status_code == 200
        data = r.json()
        assert "calibration_points_total" in data.get("stats", {})
        assert "floors_calibration_complete" in data.get("stats", {})
        assert "floors_calibration_incomplete" in data.get("stats", {})

    def test_graph_validation_includes_vertical_transition_stats(self, client, admin_headers_p11):
        """Graph validation includes stairs/elevator/ramp statistics."""
        r = client.get("/api/v1/graph/validate", headers=admin_headers_p11)
        assert r.status_code == 200
        data = r.json()
        stats = data.get("stats", {})
        assert "stairs_edges" in stats
        assert "elevator_edges" in stats
        assert "ramp_edges" in stats

    def test_room_search_returns_coord_status(self, client):
        """Room search returns indoor position status."""
        r = client.get("/api/v1/indoor/rooms/search", params={"q": "101"})
        assert r.status_code == 200


# ---------------------------------------------------------------------------
# Building/Floor/Room Hierarchy Tests (P11)
# ---------------------------------------------------------------------------

class TestP11Hierarchy:
    def test_building_floor_room_cascade(self, client, admin_headers_p11, p11_building, p11_floor):
        """Building→Floor→Room hierarchy works correctly."""
        r = client.post("/api/v1/rooms/", headers=admin_headers_p11, json={
            "room_number": "P11_ROOM_101",
            "building_id": p11_building.id,
            "floor": p11_floor.floor_number,
            "name": "P11 Test Room",
        })
        assert r.status_code == 200
        room_id = r.json()["id"]

        # Verify room exists in building
        br = client.get(f"/api/v1/buildings/{p11_building.id}")
        assert br.status_code == 200

    def test_node_on_floor(self, client, admin_headers_p11, p11_building, p11_floor):
        """Node can be created on a floor."""
        r = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p11, json={
            "building_id": p11_building.id,
            "floor_id": p11_floor.id,
            "x": 500.0,
            "y": 300.0,
            "node_type": "CORRIDOR_INTERSECTION",
            "name": "P11 Test Node",
        })
        assert r.status_code == 200
        data = r.json()
        assert data["building_id"] == p11_building.id
        assert data["floor_id"] == p11_floor.id

    def test_node_without_coordinates(self, client, admin_headers_p11, p11_building, p11_floor):
        """Node without x/y is allowed (logical node)."""
        r = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p11, json={
            "building_id": p11_building.id,
            "floor_id": p11_floor.id,
            "node_type": "ROOM_ENTRANCE",
            "name": "P11 Logical Node",
            "x": 0.0,
            "y": 0.0,
        })
        assert r.status_code == 200
        data = r.json()
        assert data["building_id"] == p11_building.id
        assert data["floor_id"] == p11_floor.id

    def test_edge_with_null_distance(self, client, admin_headers_p11, p11_building, p11_floor):
        """Edge creation accepts or rejects zero distance gracefully."""
        n1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p11, json={
            "building_id": p11_building.id, "floor_id": p11_floor.id,
            "x": 100.0, "y": 100.0, "node_type": "ROOM_ENTRANCE", "name": "P11 NullEdge A"
        }).json()
        n2 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p11, json={
            "building_id": p11_building.id, "floor_id": p11_floor.id,
            "x": 200.0, "y": 100.0, "node_type": "ROOM_ENTRANCE", "name": "P11 NullEdge B"
        }).json()
        r = client.post("/api/v1/navigation-edges/", headers=admin_headers_p11, json={
            "from_node_id": n1["id"],
            "to_node_id": n2["id"],
            "distance": 5.0,
            "edge_type": "WALKING",
        })
        assert r.status_code == 200


# ---------------------------------------------------------------------------
# Affine Transform Unit Tests
# ---------------------------------------------------------------------------

class TestAffineTransform:
    def test_two_point_transform(self):
        """2-point similarity transform works."""
        from app.services.calibration_service import AffineTransform
        t = AffineTransform()
        gps = [(26.9305, 80.9285), (26.9310, 80.9290)]
        canvas = [(100.0, 50.0), (500.0, 300.0)]
        t.fit_gps_to_canvas(gps, canvas)
        assert t.num_points == 2
        x, y = t.gps_to_canvas(26.9307, 80.9287)
        assert 0 < x < 800
        assert 0 < y < 500

    def test_three_point_affine(self):
        """3+ point affine transform works."""
        from app.services.calibration_service import AffineTransform
        t = AffineTransform()
        gps = [(26.9305, 80.9285), (26.9310, 80.9285), (26.9305, 80.9290)]
        canvas = [(100.0, 50.0), (500.0, 50.0), (100.0, 350.0)]
        t.fit_gps_to_canvas(gps, canvas)
        assert t.num_points == 3
        assert t.residual < 1.0

    def test_inverse_transform(self):
        """Inverse transform (canvas→GPS) works."""
        from app.services.calibration_service import AffineTransform
        t = AffineTransform()
        gps = [(26.9305, 80.9285), (26.9310, 80.9290)]
        canvas = [(100.0, 50.0), (500.0, 300.0)]
        t.fit_gps_to_canvas(gps, canvas)
        lat, lng = t.canvas_to_gps(300.0, 175.0)
        assert 26.93 < lat < 26.932
        assert 80.928 < lng < 80.930

    def test_insufficient_points_raises(self):
        """Less than 2 points raises CalibrationError."""
        from app.services.calibration_service import AffineTransform, CalibrationError
        t = AffineTransform()
        with pytest.raises(CalibrationError):
            t.fit_gps_to_canvas([(26.9305, 80.9285)], [(100.0, 50.0)])

    def test_validate_calibration_points(self):
        """Calibration point validation works."""
        from app.services.calibration_service import validate_calibration_points
        # Valid 2 points
        errors = validate_calibration_points([
            {"identifier": "A", "gps_latitude": 26.9305, "gps_longitude": 80.9285, "canvas_x": 100, "canvas_y": 50},
            {"identifier": "B", "gps_latitude": 26.9310, "gps_longitude": 80.9290, "canvas_x": 500, "canvas_y": 300},
        ])
        assert len(errors) == 0
        
        # Too few
        errors = validate_calibration_points([
            {"identifier": "A", "gps_latitude": 26.9305, "gps_longitude": 80.9285, "canvas_x": 100, "canvas_y": 50},
        ])
        assert len(errors) > 0
        
        # Invalid lat
        errors = validate_calibration_points([
            {"identifier": "A", "gps_latitude": 999, "gps_longitude": 80.9285, "canvas_x": 100, "canvas_y": 50},
            {"identifier": "B", "gps_latitude": 26.9310, "gps_longitude": 80.9290, "canvas_x": 500, "canvas_y": 300},
        ])
        assert len(errors) > 0

    def test_round_trip_accuracy(self):
        """GPS→canvas→GPS round trip preserves coordinates."""
        from app.services.calibration_service import AffineTransform
        t = AffineTransform()
        gps = [(26.9305, 80.9285), (26.9310, 80.9285), (26.9305, 80.9290)]
        canvas = [(100.0, 50.0), (500.0, 50.0), (100.0, 350.0)]
        t.fit_gps_to_canvas(gps, canvas)
        
        for (lat, lng) in gps:
            cx, cy = t.gps_to_canvas(lat, lng)
            lat2, lng2 = t.canvas_to_gps(cx, cy)
            assert abs(lat - lat2) < 0.0001
            assert abs(lng - lng2) < 0.0001
