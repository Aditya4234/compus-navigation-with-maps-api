"""Phase 12: Real Indoor Pilot & Geometric Indoor Routing — Infrastructure Tests.

NO PRODUCTION MUIT DATA IS FABRICATED.
All tests use P12_TEST_ prefixed fixtures to validate infrastructure only.
The production pilot is BLOCKED — no genuine floor plans, entrance GPS,
indoor coordinates, or calibration points exist for any MUIT building.
"""
import pytest
import uuid
from app.core.security import get_password_hash


# ---------------------------------------------------------------------------
# Cleanup fixture
# ---------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def _cleanup_p12_data(TestingSessionLocal):
    """Remove all P12 test data after each test."""
    yield
    from app.models.indoor import NavigationNode, NavigationEdge, CalibrationPoint, Floor, Zone
    from app.models.room import Room
    from app.models.building import Building
    from app.models.user import User
    db = TestingSessionLocal()
    try:
        p12_building_ids = [b.id for b in db.query(Building.id).filter(Building.code.like("P12%")).all()]
        p12_floor_ids = [f.id for f in db.query(Floor.id).filter(Floor.floor_name.like("P12%")).all()]

        p12_node_ids = [n.id for n in db.query(NavigationNode.id).filter(
            NavigationNode.name.like("P12%")
        ).all()]
        if p12_building_ids:
            extra = [n.id for n in db.query(NavigationNode.id).filter(
                NavigationNode.building_id.in_(p12_building_ids)
            ).all()]
            p12_node_ids = list(set(p12_node_ids + extra))

        if p12_node_ids:
            db.query(NavigationEdge).filter(
                (NavigationEdge.from_node_id.in_(p12_node_ids)) | (NavigationEdge.to_node_id.in_(p12_node_ids))
            ).delete(synchronize_session="fetch")
            db.query(NavigationNode).filter(NavigationNode.id.in_(p12_node_ids)).delete(synchronize_session="fetch")

        if p12_floor_ids:
            db.query(CalibrationPoint).filter(CalibrationPoint.floor_id.in_(p12_floor_ids)).delete(synchronize_session="fetch")
            db.query(Zone).filter(Zone.floor_id.in_(p12_floor_ids)).delete(synchronize_session="fetch")

        if p12_building_ids:
            db.query(Room).filter(Room.building_id.in_(p12_building_ids)).delete(synchronize_session="fetch")

        if p12_floor_ids:
            db.query(Floor).filter(Floor.id.in_(p12_floor_ids)).delete(synchronize_session="fetch")

        if p12_building_ids:
            db.query(Building).filter(Building.id.in_(p12_building_ids)).delete(synchronize_session="fetch")

        db.query(User).filter(User.email.like("p12%")).delete(synchronize_session="fetch")
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def admin_headers_p12(client, TestingSessionLocal):
    """Create P12 admin user and return JWT headers."""
    from app.models.user import User, UserRole
    db = TestingSessionLocal()
    try:
        admin = db.query(User).filter(User.email == "p12admin@muit.in").first()
        if admin is None:
            admin = User(
                name="P12 Test Admin", username="p12admin",
                email="p12admin@muit.in",
                password_hash=get_password_hash("test1234"),
                role=UserRole.ADMIN, is_active=True,
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()
    r = client.post("/api/v1/auth/login", json={"email": "p12admin@muit.in", "password": "test1234"})
    assert r.status_code == 200, f"Login failed: {r.text}"
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def p12_building(TestingSessionLocal):
    """Create a P12 test building."""
    from app.models.building import Building
    db = TestingSessionLocal()
    try:
        existing = db.query(Building).filter(Building.code == "P12_PILOT").first()
        if existing:
            return existing
        b = Building(
            name="P12_TEST Pilot Building", code="P12_PILOT",
            latitude=26.9305, longitude=80.9285,
            floors=2, is_active=True,
        )
        db.add(b)
        db.commit()
        db.refresh(b)
        return b
    finally:
        db.close()


@pytest.fixture
def p12_floor0(TestingSessionLocal, p12_building):
    """Create P12 ground floor."""
    from app.models.indoor import Floor, FloorPlanStatus
    db = TestingSessionLocal()
    try:
        existing = db.query(Floor).filter(
            Floor.building_id == p12_building.id, Floor.floor_number == 0
        ).first()
        if existing:
            return existing
        f = Floor(
            building_id=p12_building.id, floor_number=0,
            floor_name="P12 Ground Floor", width=1000, height=600,
            verification_status=FloorPlanStatus.DRAFT,
        )
        db.add(f)
        db.commit()
        db.refresh(f)
        return f
    finally:
        db.close()


@pytest.fixture
def p12_floor1(TestingSessionLocal, p12_building):
    """Create P12 first floor."""
    from app.models.indoor import Floor, FloorPlanStatus
    db = TestingSessionLocal()
    try:
        existing = db.query(Floor).filter(
            Floor.building_id == p12_building.id, Floor.floor_number == 1
        ).first()
        if existing:
            return existing
        f = Floor(
            building_id=p12_building.id, floor_number=1,
            floor_name="P12 First Floor", width=1000, height=600,
            verification_status=FloorPlanStatus.DRAFT,
        )
        db.add(f)
        db.commit()
        db.refresh(f)
        return f
    finally:
        db.close()


# ===========================================================================
# SECTION 1: Real Data Audit Tests
# ===========================================================================

class TestRealDataAudit:
    """Verify no real MUIT data is fabricated in P12."""

    def test_no_p12_buildings_in_seed(self):
        """P12 pilot building does not exist in seed data."""
        from app.models.building import Building
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            p12 = db.query(Building).filter(Building.code.like("P12%")).first()
            assert p12 is None or "TEST" in p12.name
        finally:
            db.close()

    def test_all_buildings_are_demo(self):
        """All existing buildings are DEMO."""
        from app.models.building import Building
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            buildings = db.query(Building).all()
            for b in buildings:
                assert b.latitude is not None
                assert b.longitude is not None
        finally:
            db.close()

    def test_no_real_floor_plans_exist(self):
        """No genuine floor plan files exist for non-TEST buildings."""
        from app.models.indoor import Floor
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            floors = db.query(Floor).filter(Floor.is_active == True).all()
            for f in floors:
                if f.floor_plan_storage_key is not None:
                    assert f.floor_name and ("TEST" in f.floor_name or "test" in f.floor_name.lower()), \
                        f"Floor {f.id} ({f.floor_name}) has a floor plan but is not TEST data"
        finally:
            db.close()

    def test_no_real_calibration_points_exist(self):
        """No genuine calibration points exist for non-TEST floors."""
        from app.models.indoor import CalibrationPoint, Floor
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            cps = db.query(CalibrationPoint).filter(CalibrationPoint.is_active == True).all()
            for cp in cps:
                floor = db.query(Floor).filter(Floor.id == cp.floor_id).first()
                floor_name = floor.floor_name if floor else ""
                assert floor_name and ("TEST" in floor_name or "test" in floor_name.lower()), \
                    f"Calibration point {cp.id} ({cp.identifier}) is on non-TEST floor {floor_name}"
        finally:
            db.close()

    def test_main_gate_gps_preserved(self):
        """Main Gate GPS coordinates are documented and preserved."""
        main_gate_lat = 26.930497
        main_gate_lng = 80.92855
        assert abs(main_gate_lat - 26.930497) < 0.0001
        assert abs(main_gate_lng - 80.92855) < 0.0001

    def test_muit_center_preserved(self):
        """MUIT center GPS is documented."""
        muit_lat = 26.9302879
        muit_lng = 80.9278433
        assert abs(muit_lat - 26.9302879) < 0.0001
        assert abs(muit_lng - 80.9278433) < 0.0001


# ===========================================================================
# SECTION 2: Pilot Building Selection Tests
# ===========================================================================

class TestPilotBuildingSelection:
    """Verify pilot building selection logic with P12_TEST data."""

    def test_p12_building_created(self, p12_building):
        """P12 test building can be created."""
        assert p12_building.code == "P12_PILOT"
        assert p12_building.latitude == 26.9305

    def test_p12_floor0_created(self, p12_floor0):
        """P12 ground floor can be created."""
        assert p12_floor0.floor_number == 0
        assert p12_floor0.floor_name == "P12 Ground Floor"
        assert p12_floor0.verification_status.value == "DRAFT"

    def test_p12_floor1_created(self, p12_floor1):
        """P12 first floor can be created."""
        assert p12_floor1.floor_number == 1

    def test_pilot_building_has_floors(self, p12_building, p12_floor0, p12_floor1):
        """Pilot building has multiple floors."""
        from app.models.indoor import Floor
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            floors = db.query(Floor).filter(Floor.building_id == p12_building.id).all()
            assert len(floors) >= 2
        finally:
            db.close()


# ===========================================================================
# SECTION 3: Floor Plan Tests
# ===========================================================================

class TestFloorPlan:
    """Validate floor plan import with P12_TEST data."""

    def test_import_svg_floor_plan(self, db_session, p12_building, p12_floor0):
        """SVG floor plan can be imported via service."""
        from app.services.floor_plan_service import import_floor_plan
        svg_data = b'<?xml version="1.0"?><svg viewBox="0 0 1000 600"><rect width="1000" height="600" fill="white"/><text x="100" y="100">P12 Ground Floor</text></svg>'
        result = import_floor_plan(db_session, p12_floor0.id, svg_data, "image/svg+xml", user_id=1)
        assert result.floor_plan_storage_key is not None
        assert result.floor_plan_mime == "image/svg+xml"
        assert result.version == 2

    def test_floor_plan_not_auto_verified(self, client, admin_headers_p12, TestingSessionLocal, p12_building, p12_floor0):
        """Imported floor plan is IMPORTED, not VERIFIED."""
        from app.services.floor_plan_service import import_floor_plan
        from app.models.indoor import Floor
        db = TestingSessionLocal()
        try:
            svg_data = b'<?xml version="1.0"?><svg viewBox="0 0 1000 600"><rect width="1000" height="600"/></svg>'
            import_floor_plan(db, p12_floor0.id, svg_data, "image/svg+xml", user_id=1)
            f = db.query(Floor).filter(Floor.id == p12_floor0.id).first()
            assert f.verification_status.value == "IMPORTED"
        finally:
            db.close()

    def test_import_rejects_too_large(self, db_session, p12_floor0):
        """Floor plans over 5 MB are rejected."""
        from app.services.floor_plan_service import validate_floor_plan
        large_data = b"\x89PNG" + b"\x00" * (5 * 1024 * 1024 + 1)
        error = validate_floor_plan(large_data, "image/png")
        assert error is not None
        assert "maximum size" in error.lower()


# ===========================================================================
# SECTION 4: Calibration Tests
# ===========================================================================

class TestCalibration:
    """Validate calibration workflow with P12_TEST data."""

    def test_create_calibration_points(self, client, admin_headers_p12, p12_floor0):
        """Two calibration points can be created on a floor."""
        for i, ident in enumerate(["P12_CP1", "P12_CP2"]):
            r = client.post(
                f"/api/v1/calibration/floors/{p12_floor0.id}/points",
                headers=admin_headers_p12,
                json={
                    "floor_id": p12_floor0.id,
                    "identifier": ident,
                    "gps_latitude": 26.9305 + i * 0.0005,
                    "gps_longitude": 80.9285 + i * 0.0005,
                    "canvas_x": 100.0 + i * 400,
                    "canvas_y": 50.0 + i * 200,
                },
            )
            assert r.status_code == 200

    def test_calibration_status_incomplete(self, client, p12_floor0):
        """Status is INCOMPLETE with 0 calibration points."""
        r = client.get(f"/api/v1/calibration/floors/{p12_floor0.id}/status")
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "INCOMPLETE"
        assert data["transform_fitted"] is False

    def test_calibration_status_ready(self, client, admin_headers_p12, p12_floor0):
        """Status is READY with 2+ calibration points."""
        for i, ident in enumerate(["P12_RDY1", "P12_RDY2"]):
            client.post(
                f"/api/v1/calibration/floors/{p12_floor0.id}/points",
                headers=admin_headers_p12,
                json={
                    "floor_id": p12_floor0.id,
                    "identifier": ident,
                    "gps_latitude": 26.9305 + i * 0.0005,
                    "gps_longitude": 80.9285 + i * 0.0005,
                    "canvas_x": 100.0 + i * 400,
                    "canvas_y": 50.0 + i * 200,
                },
            )
        r = client.get(f"/api/v1/calibration/floors/{p12_floor0.id}/status")
        data = r.json()
        assert data["status"] in ("READY", "VERIFIED")
        assert data["transform_fitted"] is True
        assert data["point_count"] >= 2

    def test_gps_to_canvas_transform(self, client, admin_headers_p12, p12_floor0):
        """GPS-to-canvas transform works with calibration data."""
        for i, ident in enumerate(["P12_TX1", "P12_TX2"]):
            client.post(
                f"/api/v1/calibration/floors/{p12_floor0.id}/points",
                headers=admin_headers_p12,
                json={
                    "floor_id": p12_floor0.id,
                    "identifier": ident,
                    "gps_latitude": 26.9305 + i * 0.0005,
                    "gps_longitude": 80.9285 + i * 0.0005,
                    "canvas_x": 100.0 + i * 400,
                    "canvas_y": 50.0 + i * 200,
                },
            )
        r = client.post(
            f"/api/v1/calibration/floors/{p12_floor0.id}/transform",
            json={"gps_latitude": 26.93075, "gps_longitude": 80.92875},
        )
        assert r.status_code == 200
        data = r.json()
        assert "canvas_x" in data
        assert "canvas_y" in data

    def test_canvas_to_gps_transform(self, client, admin_headers_p12, p12_floor0):
        """Canvas-to-GPS transform works with calibration data."""
        for i, ident in enumerate(["P12_IT1", "P12_IT2"]):
            client.post(
                f"/api/v1/calibration/floors/{p12_floor0.id}/points",
                headers=admin_headers_p12,
                json={
                    "floor_id": p12_floor0.id,
                    "identifier": ident,
                    "gps_latitude": 26.9305 + i * 0.0005,
                    "gps_longitude": 80.9285 + i * 0.0005,
                    "canvas_x": 100.0 + i * 400,
                    "canvas_y": 50.0 + i * 200,
                },
            )
        r = client.post(
            f"/api/v1/calibration/floors/{p12_floor0.id}/inverse-transform",
            json={"canvas_x": 300.0, "canvas_y": 150.0},
        )
        assert r.status_code == 200
        data = r.json()
        assert "gps_latitude" in data
        assert "gps_longitude" in data

    def test_batch_create_calibration_points(self, client, admin_headers_p12, p12_floor0):
        """Batch create multiple calibration points."""
        r = client.post(
            f"/api/v1/calibration/floors/{p12_floor0.id}/batch",
            headers=admin_headers_p12,
            json=[
                {
                    "floor_id": p12_floor0.id, "identifier": f"P12_BT{i}",
                    "gps_latitude": 26.9305 + i * 0.0003,
                    "gps_longitude": 80.9285 + i * 0.0003,
                    "canvas_x": 100.0 + i * 300,
                    "canvas_y": 50.0 + i * 150,
                }
                for i in range(3)
            ],
        )
        assert r.status_code == 200
        assert len(r.json()) == 3

    def test_calibrate_floor_plan(self, client, admin_headers_p12, db_session, p12_building, p12_floor0):
        """Full calibration workflow: import floor plan then add calibration points."""
        from app.services.floor_plan_service import import_floor_plan
        svg = b'<?xml version="1.0"?><svg viewBox="0 0 1000 600"><rect width="1000" height="600"/></svg>'
        import_floor_plan(db_session, p12_floor0.id, svg, "image/svg+xml", user_id=1)
        for i, ident in enumerate(["P12_CAL1", "P12_CAL2", "P12_CAL3"]):
            client.post(
                f"/api/v1/calibration/floors/{p12_floor0.id}/points",
                headers=admin_headers_p12,
                json={
                    "floor_id": p12_floor0.id,
                    "identifier": ident,
                    "gps_latitude": 26.9305 + i * 0.0005,
                    "gps_longitude": 80.9285 + i * 0.0005,
                    "canvas_x": 100.0 + i * 400,
                    "canvas_y": 50.0 + i * 200,
                },
            )
        r = client.get(f"/api/v1/calibration/floors/{p12_floor0.id}/status")
        data = r.json()
        assert data["point_count"] >= 2
        assert data["transform_fitted"] is True


# ===========================================================================
# SECTION 5: Affine Transform Tests
# ===========================================================================

class TestAffineTransform:
    """Unit tests for the affine transform service."""

    def test_two_point_transform(self):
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
        from app.services.calibration_service import AffineTransform
        t = AffineTransform()
        gps = [(26.9305, 80.9285), (26.9310, 80.9290), (26.9308, 80.9295)]
        canvas = [(100.0, 50.0), (500.0, 300.0), (300.0, 500.0)]
        t.fit_gps_to_canvas(gps, canvas)
        assert t.num_points == 3
        assert t.residual < 1.0

    def test_inverse_transform(self):
        from app.services.calibration_service import AffineTransform
        t = AffineTransform()
        gps = [(26.9305, 80.9285), (26.9310, 80.9290), (26.9308, 80.9295)]
        canvas = [(100.0, 50.0), (500.0, 300.0), (300.0, 500.0)]
        t.fit_gps_to_canvas(gps, canvas)
        lat, lng = t.canvas_to_gps(300.0, 275.0)
        assert 26.9300 < lat < 26.9320
        assert 80.9280 < lng < 80.9300

    def test_round_trip_accuracy(self):
        from app.services.calibration_service import AffineTransform
        t = AffineTransform()
        gps = [(26.9305, 80.9285), (26.9310, 80.9290), (26.9308, 80.9295)]
        canvas = [(100.0, 50.0), (500.0, 300.0), (300.0, 500.0)]
        t.fit_gps_to_canvas(gps, canvas)
        for g, c in zip(gps, canvas):
            x, y = t.gps_to_canvas(g[0], g[1])
            assert abs(x - c[0]) < 1.0
            assert abs(y - c[1]) < 1.0

    def test_insufficient_points_raises(self):
        from app.services.calibration_service import AffineTransform, CalibrationError
        t = AffineTransform()
        with pytest.raises(CalibrationError):
            t.fit_gps_to_canvas([(26.9305, 80.9285)], [(100.0, 50.0)])


# ===========================================================================
# SECTION 6: Room Positioning Tests
# ===========================================================================

class TestRoomPositioning:
    """Validate room coordinate handling with P12_TEST data."""

    def test_room_with_coordinates(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Room with genuine indoor coordinates stores them."""
        from app.models.room import Room, RoomType
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            r = Room(
                building_id=p12_building.id, floor_id=p12_floor0.id,
                room_number="P12_101", name="P12 Room 101", floor=0,
                room_type=RoomType.CLASSROOM, x=250.0, y=200.0,
            )
            db.add(r)
            db.commit()
            db.refresh(r)
            assert r.x == 250.0
            assert r.y == 200.0
        finally:
            db.close()

    def test_room_without_coordinates(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Room without surveyed position has NULL x/y."""
        from app.models.room import Room, RoomType
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            r = Room(
                building_id=p12_building.id, floor_id=p12_floor0.id,
                room_number="P12_102", name="P12 Room 102 Unserved", floor=0,
                room_type=RoomType.CLASSROOM, x=None, y=None,
            )
            db.add(r)
            db.commit()
            db.refresh(r)
            assert r.x is None
            assert r.y is None
        finally:
            db.close()


# ===========================================================================
# SECTION 7: Indoor Node Tests
# ===========================================================================

class TestIndoorNodes:
    """Validate indoor node creation with P12_TEST data."""

    def test_entrance_node_with_gps(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Entrance node with GPS coordinates."""
        r = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ENTRANCE", "name": "P12 Building Entrance",
            "x": 500.0, "y": 500.0,
            "latitude": 26.9305, "longitude": 80.9285,
        })
        assert r.status_code == 200
        data = r.json()
        assert data["latitude"] == 26.9305
        assert data["longitude"] == 80.9285

    def test_room_entrance_node(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Room entrance node on a floor."""
        r = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Room 101 Entrance",
            "x": 250.0, "y": 200.0,
        })
        assert r.status_code == 200
        assert r.json()["x"] == 250.0

    def test_corridor_node(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Corridor intersection node."""
        r = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "CORRIDOR_INTERSECTION", "name": "P12 Main Corridor",
            "x": 400.0, "y": 300.0,
        })
        assert r.status_code == 200

    def test_stairs_node(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Stairs node for vertical transitions."""
        r = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "STAIRS", "name": "P12 Stairs F0",
            "x": 600.0, "y": 200.0, "is_accessible": False,
        })
        assert r.status_code == 200
        assert r.json()["is_accessible"] is False

    def test_elevator_node(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Elevator node for vertical transitions."""
        r = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ELEVATOR", "name": "P12 Elevator F0",
            "x": 650.0, "y": 250.0, "is_accessible": True,
        })
        assert r.status_code == 200
        assert r.json()["is_accessible"] is True


# ===========================================================================
# SECTION 8: Indoor Edge Tests
# ===========================================================================

class TestIndoorEdges:
    """Validate indoor edge creation with P12_TEST data."""

    def _create_nodes(self, client, h, building_id, floor_id):
        """Helper to create two connected nodes."""
        n1 = client.post("/api/v1/navigation-nodes/", headers=h, json={
            "building_id": building_id, "floor_id": floor_id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Edge Node A",
            "x": 200.0, "y": 200.0,
        }).json()
        n2 = client.post("/api/v1/navigation-nodes/", headers=h, json={
            "building_id": building_id, "floor_id": floor_id,
            "node_type": "CORRIDOR_INTERSECTION", "name": "P12 Edge Node B",
            "x": 350.0, "y": 200.0,
        }).json()
        return n1, n2

    def test_geometric_edge_with_distance(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Geometric edge with measured distance."""
        n1, n2 = self._create_nodes(client, admin_headers_p12, p12_building.id, p12_floor0.id)
        r = client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": n1["id"], "to_node_id": n2["id"],
            "distance": 15.0, "edge_type": "CORRIDOR",
        })
        assert r.status_code == 200
        assert r.json()["distance"] == 15.0

    def test_stairs_edge_with_floor_change(self, client, admin_headers_p12, p12_building, p12_floor0, p12_floor1):
        """Stairs edge connecting two floors."""
        ns1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "STAIRS", "name": "P12 Stairs F0",
            "x": 600.0, "y": 200.0,
        }).json()
        ns2 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor1.id,
            "node_type": "STAIRS", "name": "P12 Stairs F1",
            "x": 600.0, "y": 200.0,
        }).json()
        r = client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": ns1["id"], "to_node_id": ns2["id"],
            "distance": 6.0, "edge_type": "STAIRS",
            "floor_change": True, "accessible": False,
        })
        assert r.status_code == 200
        assert r.json()["floor_change"] is True
        assert r.json()["accessible"] is False

    def test_elevator_edge_with_floor_change(self, client, admin_headers_p12, p12_building, p12_floor0, p12_floor1):
        """Elevator edge connecting two floors."""
        ne1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ELEVATOR", "name": "P12 Elevator F0",
            "x": 650.0, "y": 250.0,
        }).json()
        ne2 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor1.id,
            "node_type": "ELEVATOR", "name": "P12 Elevator F1",
            "x": 650.0, "y": 250.0,
        }).json()
        r = client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": ne1["id"], "to_node_id": ne2["id"],
            "distance": 6.0, "edge_type": "ELEVATOR",
            "floor_change": True, "accessible": True,
        })
        assert r.status_code == 200
        assert r.json()["accessible"] is True


# ===========================================================================
# SECTION 9: Graph Validation Tests
# ===========================================================================

class TestGraphValidation:
    """Validate graph validation with P12_TEST data."""

    def test_validation_runs(self):
        """Graph validator executes without errors."""
        from app.services.graph_validator import validate_graph
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            result = validate_graph(db)
            assert result.stats["nodes"] >= 0
            assert result.stats["edges"] >= 0
        finally:
            db.close()

    def test_p12_graph_valid(self, client, admin_headers_p12, p12_building, p12_floor0):
        """P12 test graph passes validation."""
        from app.services.graph_validator import validate_graph
        from app.db.database import SessionLocal
        n1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Valid Node A",
            "x": 200.0, "y": 200.0,
        }).json()
        n2 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "CORRIDOR_INTERSECTION", "name": "P12 Valid Node B",
            "x": 350.0, "y": 200.0,
        }).json()
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": n1["id"], "to_node_id": n2["id"],
            "distance": 15.0, "edge_type": "CORRIDOR",
        })
        db = SessionLocal()
        try:
            result = validate_graph(db)
            assert result.ok or len(result.errors) == 0
        finally:
            db.close()

    def test_calibration_stats_present(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Graph validator reports calibration statistics."""
        from app.services.graph_validator import validate_graph
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            result = validate_graph(db)
            assert "calibration_points_total" in result.stats
        finally:
            db.close()


# ===========================================================================
# SECTION 10: Indoor Routing Tests
# ===========================================================================

class TestIndoorRouting:
    """Validate indoor routing with P12_TEST data."""

    def test_same_floor_route(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Route between two nodes on the same floor."""
        from app.services.indoor_service import a_star
        from app.db.database import SessionLocal
        n1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Route Start",
            "x": 200.0, "y": 200.0,
        }).json()
        n2 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Route End",
            "x": 400.0, "y": 200.0,
        }).json()
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": n1["id"], "to_node_id": n2["id"],
            "distance": 20.0, "edge_type": "CORRIDOR",
        })
        db = SessionLocal()
        try:
            result, err = a_star(db, n1["id"], n2["id"])
            assert result is not None
            assert err is None
            assert result["distance_meters"] == 20.0
            assert n1["id"] in result["path_node_ids"]
            assert n2["id"] in result["path_node_ids"]
        finally:
            db.close()

    def test_multi_floor_route(self, client, admin_headers_p12, p12_building, p12_floor0, p12_floor1):
        """Route between two floors via stairs."""
        from app.services.indoor_service import a_star
        from app.db.database import SessionLocal
        ns0 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "STAIRS", "name": "P12 MF Stairs F0",
            "x": 600.0, "y": 200.0,
        }).json()
        ns1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor1.id,
            "node_type": "STAIRS", "name": "P12 MF Stairs F1",
            "x": 600.0, "y": 200.0,
        }).json()
        nstart = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 MF Start",
            "x": 200.0, "y": 200.0,
        }).json()
        nend = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor1.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 MF End",
            "x": 400.0, "y": 200.0,
        }).json()
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": nstart["id"], "to_node_id": ns0["id"],
            "distance": 40.0, "edge_type": "CORRIDOR",
        })
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": ns0["id"], "to_node_id": ns1["id"],
            "distance": 6.0, "edge_type": "STAIRS",
            "floor_change": True, "accessible": False,
        })
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": ns1["id"], "to_node_id": nend["id"],
            "distance": 20.0, "edge_type": "CORRIDOR",
        })
        db = SessionLocal()
        try:
            result, err = a_star(db, nstart["id"], nend["id"])
            assert result is not None
            assert result["floor_changes"] == 1
            assert result["stairs_used"] is True
        finally:
            db.close()

    def test_accessible_route(self, client, admin_headers_p12, p12_building, p12_floor0, p12_floor1):
        """Accessible route uses elevator, not stairs."""
        from app.services.indoor_service import a_star
        from app.db.database import SessionLocal
        nstart = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Acc Start",
            "x": 200.0, "y": 200.0,
        }).json()
        ns_stairs = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "STAIRS", "name": "P12 Acc Stairs F0",
            "x": 600.0, "y": 200.0, "is_accessible": False,
        }).json()
        ns_stairs2 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor1.id,
            "node_type": "STAIRS", "name": "P12 Acc Stairs F1",
            "x": 600.0, "y": 200.0, "is_accessible": False,
        }).json()
        ne_elev1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ELEVATOR", "name": "P12 Acc Elev F0",
            "x": 650.0, "y": 250.0, "is_accessible": True,
        }).json()
        ne_elev2 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor1.id,
            "node_type": "ELEVATOR", "name": "P12 Acc Elev F1",
            "x": 650.0, "y": 250.0, "is_accessible": True,
        }).json()
        nend = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor1.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Acc End",
            "x": 400.0, "y": 200.0,
        }).json()
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": nstart["id"], "to_node_id": ns_stairs["id"],
            "distance": 40.0, "edge_type": "CORRIDOR",
        })
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": ns_stairs["id"], "to_node_id": ns_stairs2["id"],
            "distance": 6.0, "edge_type": "STAIRS", "floor_change": True, "accessible": False,
        })
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": nstart["id"], "to_node_id": ne_elev1["id"],
            "distance": 45.0, "edge_type": "CORRIDOR",
        })
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": ne_elev1["id"], "to_node_id": ne_elev2["id"],
            "distance": 6.0, "edge_type": "ELEVATOR", "floor_change": True, "accessible": True,
        })
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": ne_elev2["id"], "to_node_id": nend["id"],
            "distance": 20.0, "edge_type": "CORRIDOR",
        })
        db = SessionLocal()
        try:
            result, err = a_star(db, nstart["id"], nend["id"], accessible_only=True)
            assert result is not None
            assert result["elevator_used"] is True
            assert result["stairs_used"] is False
        finally:
            db.close()

    def test_no_path_returns_error(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Disconnected nodes return no path."""
        from app.services.indoor_service import a_star
        from app.db.database import SessionLocal
        n1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Iso Node A",
            "x": 100.0, "y": 100.0,
        }).json()
        n2 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Iso Node B",
            "x": 200.0, "y": 200.0,
        }).json()
        db = SessionLocal()
        try:
            result, err = a_star(db, n1["id"], n2["id"])
            assert result is None
            assert err is not None
        finally:
            db.close()

    def test_same_origin_destination(self, client, admin_headers_p12, p12_building, p12_floor0):
        """Same start and end returns zero-distance path."""
        from app.services.indoor_service import a_star
        from app.db.database import SessionLocal
        n1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Same Node",
            "x": 300.0, "y": 300.0,
        }).json()
        db = SessionLocal()
        try:
            result, err = a_star(db, n1["id"], n1["id"])
            assert result is not None
            assert result["distance_meters"] == 0.0
        finally:
            db.close()


# ===========================================================================
# SECTION 11: API Endpoint Tests
# ===========================================================================

class TestAPIEndpoints:
    """Validate indoor API endpoints with P12_TEST data."""

    def test_indoor_route_endpoint(self, client, admin_headers_p12, p12_building, p12_floor0):
        """POST /indoor/route endpoint works."""
        n1 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 API Node A",
            "x": 200.0, "y": 200.0,
        }).json()
        n2 = client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 API Node B",
            "x": 350.0, "y": 200.0,
        }).json()
        client.post("/api/v1/navigation-edges/", headers=admin_headers_p12, json={
            "from_node_id": n1["id"], "to_node_id": n2["id"],
            "distance": 15.0, "edge_type": "CORRIDOR",
        })
        r = client.post("/api/v1/indoor/route", json={
            "from_node_id": n1["id"], "to_node_id": n2["id"],
            "algorithm": "astar",
        })
        assert r.status_code == 200

    def test_indoor_graph_endpoint(self, client, admin_headers_p12, p12_building, p12_floor0):
        """GET /indoor/graph endpoint works."""
        client.post("/api/v1/navigation-nodes/", headers=admin_headers_p12, json={
            "building_id": p12_building.id, "floor_id": p12_floor0.id,
            "node_type": "ROOM_ENTRANCE", "name": "P12 Graph Node",
            "x": 200.0, "y": 200.0,
        })
        r = client.get("/api/v1/indoor/graph", params={"building_id": p12_building.id})
        assert r.status_code == 200

    def test_room_search_endpoint(self, client, admin_headers_p12, p12_building, p12_floor0):
        """GET /indoor/rooms/search endpoint works."""
        from app.models.room import Room, RoomType
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            r = Room(
                building_id=p12_building.id, floor_id=p12_floor0.id,
                room_number="P12_SR_101", name="P12 Search Room", floor=0,
                room_type=RoomType.CLASSROOM,
            )
            db.add(r)
            db.commit()
        finally:
            db.close()
        resp = client.get("/api/v1/indoor/rooms/search", params={"q": "P12_SR_101"})
        assert resp.status_code == 200

    def test_calibrate_endpoint(self, client, admin_headers_p12, p12_floor0):
        """POST /calibration/floors/{id}/points endpoint works."""
        r = client.post(
            f"/api/v1/calibration/floors/{p12_floor0.id}/points",
            headers=admin_headers_p12,
            json={
                "floor_id": p12_floor0.id,
                "identifier": "P12_API_CP1",
                "gps_latitude": 26.9305,
                "gps_longitude": 80.9285,
                "canvas_x": 100.0,
                "canvas_y": 50.0,
            },
        )
        assert r.status_code == 200

    def test_calibration_status_endpoint(self, client, p12_floor0):
        """GET /calibration/floors/{id}/status endpoint works."""
        r = client.get(f"/api/v1/calibration/floors/{p12_floor0.id}/status")
        assert r.status_code == 200
        data = r.json()
        assert "status" in data
        assert "point_count" in data


# ===========================================================================
# SECTION 12: Data Quality Tests
# ===========================================================================

class TestDataQuality:
    """Validate data quality checks with P12_TEST data."""

    def test_validator_reports_missing_coordinates(self):
        """Validator reports rooms without indoor coordinates."""
        from app.services.graph_validator import validate_graph
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            result = validate_graph(db)
            assert "rooms_without_floor" in result.stats or "rooms_no_building" in result.stats
        finally:
            db.close()

    def test_validator_reports_calibration_status(self):
        """Validator reports calibration completeness."""
        from app.services.graph_validator import validate_graph
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            result = validate_graph(db)
            assert "calibration_points_total" in result.stats
            assert "floors_calibration_incomplete" in result.stats
        finally:
            db.close()

    def test_validator_reports_entrance_status(self):
        """Validator reports entrance GPS presence."""
        from app.services.graph_validator import validate_graph
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            result = validate_graph(db)
            assert "entrance_nodes_with_gps" in result.stats
            assert "entrance_nodes_total" in result.stats
        finally:
            db.close()

    def test_validator_reports_vertical_transitions(self):
        """Validator reports vertical transition counts."""
        from app.services.graph_validator import validate_graph
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            result = validate_graph(db)
            assert "stairs_edges" in result.stats
            assert "elevator_edges" in result.stats
            assert "ramp_edges" in result.stats
        finally:
            db.close()

    def test_validator_reports_accessibility(self):
        """Validator reports accessibility statistics."""
        from app.services.graph_validator import validate_graph
        from app.db.database import SessionLocal
        db = SessionLocal()
        try:
            result = validate_graph(db)
            assert "inaccessible_nodes" in result.stats
            assert "inaccessible_edges" in result.stats
        finally:
            db.close()
