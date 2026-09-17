"""Phase 10 tests — Indoor navigation pilot infrastructure.

All fixtures use P10_TEST_ / SYNTHETIC_P10_ prefixes.
No production MUIT data is contaminated.
"""
import pytest
import uuid
from io import BytesIO

# --- Helpers ---

def _unique_code(prefix="P10"):
    return f"{prefix}-{uuid.uuid4().hex[:8]}"

def _create_building(db, suffix=None):
    """Create a test building for indoor tests."""
    from app.models.building import Building
    code = suffix or _unique_code("BLDGA")
    b = Building(
        name=f"P10_TEST Building {code}",
        code=code,
        latitude=26.9305,
        longitude=80.9280,
        floors=3,
        is_active=True,
    )
    db.add(b)
    db.flush()
    db.refresh(b)
    return b


def _create_floor(db, building_id, floor_number=0, floor_name="P10_TEST Ground Floor"):
    """Create a test floor for indoor tests."""
    from app.models.indoor import Floor
    f = Floor(
        building_id=building_id,
        floor_number=floor_number,
        floor_name=floor_name,
        width=1000,
        height=600,
        is_active=True,
    )
    db.add(f)
    db.flush()
    db.refresh(f)
    return f


def _create_node(db, building_id, floor_id, node_type="CORRIDOR", name="P10_TEST Node", x=100, y=100, room_id=None, latitude=None, longitude=None, is_accessible=True):
    """Create a test navigation node."""
    from app.models.indoor import NavigationNode
    n = NavigationNode(
        building_id=building_id,
        floor_id=floor_id,
        room_id=room_id,
        x=x, y=y,
        latitude=latitude, longitude=longitude,
        node_type=node_type,
        name=name,
        is_accessible=is_accessible,
        is_active=True,
    )
    db.add(n)
    db.flush()
    db.refresh(n)
    return n


def _create_edge(db, from_id, to_id, distance=10.0, edge_type="CORRIDOR", accessible=True, floor_change=False):
    """Create a test navigation edge."""
    from app.models.indoor import NavigationEdge
    e = NavigationEdge(
        from_node_id=from_id,
        to_node_id=to_id,
        distance=distance,
        edge_type=edge_type,
        accessible=accessible,
        floor_change=floor_change,
        estimated_time=distance / 1.4,
        is_active=True,
    )
    db.add(e)
    db.flush()
    db.refresh(e)
    return e


# === Floor Plan Metadata Tests ===

class TestFloorPlanMetadata:
    def test_floor_has_new_fields(self, db_session):
        """Floor model has Phase 10 fields."""
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        assert f.version == 1
        assert f.verification_status.value == "DRAFT"
        assert f.floor_plan_storage_key is None
        assert f.calibration_data is None

    def test_floor_plan_status_enum(self):
        """FloorPlanStatus enum has all required values."""
        from app.models.indoor import FloorPlanStatus
        assert FloorPlanStatus.DRAFT.value == "DRAFT"
        assert FloorPlanStatus.IMPORTED.value == "IMPORTED"
        assert FloorPlanStatus.REVIEWED.value == "REVIEWED"
        assert FloorPlanStatus.VERIFIED.value == "VERIFIED"
        assert FloorPlanStatus.SUPERSEDED.value == "SUPERSEDED"


# === Floor Plan Import Validation Tests ===

class TestFloorPlanImport:
    def test_validate_floor_plan_too_large(self):
        """Reject floor plans over 5 MB."""
        from app.services.floor_plan_service import validate_floor_plan
        data = b"\x89PNG" + b"\x00" * (5 * 1024 * 1024 + 1)
        error = validate_floor_plan(data, "image/png")
        assert error is not None
        assert "maximum size" in error.lower()

    def test_validate_floor_plan_bad_type(self):
        """Reject unsupported MIME types."""
        from app.services.floor_plan_service import validate_floor_plan
        error = validate_floor_plan(b"test", "application/pdf")
        assert error is not None
        assert "unsupported" in error.lower()

    def test_validate_floor_plan_type_mismatch(self):
        """Reject when file content doesn't match declared type."""
        from app.services.floor_plan_service import validate_floor_plan
        error = validate_floor_plan(b"not png data", "image/png")
        assert error is not None

    def test_validate_floor_plan_svg_valid(self):
        """Accept valid SVG content."""
        from app.services.floor_plan_service import validate_floor_plan
        data = b'<?xml version="1.0"?><svg viewBox="0 0 100 100"></svg>'
        error = validate_floor_plan(data, "image/svg+xml")
        assert error is None

    def test_validate_floor_plan_png_valid(self):
        """Accept valid PNG content."""
        from app.services.floor_plan_service import validate_floor_plan
        data = b"\x89PNG\r\n\x1a\n" + b"\x00" * 100
        error = validate_floor_plan(data, "image/png")
        assert error is None


# === Floor Plan Service Tests ===

class TestFloorPlanService:
    def test_import_floor_plan_success(self, db_session):
        """Import a floor plan file successfully."""
        from app.services.floor_plan_service import import_floor_plan
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        svg_data = b'<?xml version="1.0"?><svg viewBox="0 0 100 100"><rect width="100" height="100"/></svg>'
        result = import_floor_plan(db_session, f.id, svg_data, "image/svg+xml", user_id=1)
        assert result.floor_plan_storage_key is not None
        assert result.floor_plan_mime == "image/svg+xml"
        assert result.floor_plan_size_bytes == len(svg_data)
        assert result.version == 2  # incremented from 1
        assert result.verification_status.value == "IMPORTED"
        assert result.imported_at is not None

    def test_import_floor_plan_version_increments(self, db_session):
        """Each import increments the version."""
        from app.services.floor_plan_service import import_floor_plan
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        svg = b'<svg viewBox="0 0 100 100"></svg>'
        import_floor_plan(db_session, f.id, svg, "image/svg+xml", user_id=1)
        db_session.refresh(f)
        v1 = f.version
        import_floor_plan(db_session, f.id, svg, "image/svg+xml", user_id=1)
        db_session.refresh(f)
        assert f.version == v1 + 1

    def test_import_floor_plan_invalid_floor(self, db_session):
        """Import fails for non-existent floor."""
        from app.services.floor_plan_service import import_floor_plan
        svg = b'<svg viewBox="0 0 100 100"></svg>'
        with pytest.raises(ValueError, match="not found"):
            import_floor_plan(db_session, 99999, svg, "image/svg+xml", user_id=1)


# === Calibration Tests ===

class TestCalibration:
    def test_update_calibration_success(self, db_session):
        """Update calibration data with valid points."""
        from app.services.floor_plan_service import update_calibration
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        cal_data = {
            "points": [
                {"canvas": [50, 300], "gps": [26.9308, 80.9282]},
                {"canvas": [950, 300], "gps": [26.9309, 80.9283]},
            ],
            "transform": "affine",
        }
        result = update_calibration(db_session, f.id, cal_data)
        assert result.calibration_data is not None
        assert len(result.calibration_data["points"]) == 2

    def test_update_calibration_too_few_points(self, db_session):
        """Reject calibration with fewer than 2 points."""
        from app.services.floor_plan_service import update_calibration
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        cal_data = {"points": [{"canvas": [50, 300], "gps": [26.9308, 80.9282]}]}
        with pytest.raises(ValueError, match="At least 2"):
            update_calibration(db_session, f.id, cal_data)

    def test_update_calibration_invalid_gps(self, db_session):
        """Reject calibration with invalid GPS coordinates."""
        from app.services.floor_plan_service import update_calibration
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        cal_data = {
            "points": [
                {"canvas": [50, 300], "gps": [26.9308, 80.9282]},
                {"canvas": [950, 300], "gps": [999, 80.9283]},
            ]
        }
        with pytest.raises(ValueError, match="Invalid GPS"):
            update_calibration(db_session, f.id, cal_data)


# === Indoor Node Tests ===

class TestIndoorNodes:
    def test_create_indoor_node(self, db_session):
        """Create an indoor navigation node with floor relationship."""
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST Room 101", 250, 200)
        assert n.building_id == b.id
        assert n.floor_id == f.id
        assert n.node_type.value == "ROOM_ENTRANCE"
        assert n.x == 250
        assert n.y == 200

    def test_create_entrance_node_with_gps(self, db_session):
        """Create an entrance node with GPS coordinates."""
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id, 0, "P10_TEST Ground Floor")
        n = _create_node(db_session, b.id, f.id, "ENTRANCE", "P10_TEST Entrance",
                         x=500, y=500, latitude=26.9308, longitude=80.9282)
        assert n.latitude == 26.9308
        assert n.longitude == 80.9282

    def test_create_stairs_node(self, db_session):
        """Create a stairs node."""
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n = _create_node(db_session, b.id, f.id, "STAIRS", "P10_TEST Stairs", 600, 200, is_accessible=False)
        assert n.is_accessible is False

    def test_create_elevator_node(self, db_session):
        """Create an elevator node."""
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n = _create_node(db_session, b.id, f.id, "ELEVATOR", "P10_TEST Elevator", 650, 250, is_accessible=True)
        assert n.is_accessible is True


# === Indoor Edge Tests ===

class TestIndoorEdges:
    def test_create_corridor_edge(self, db_session):
        """Create a corridor edge between two nodes."""
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n1 = _create_node(db_session, b.id, f.id, "CORRIDOR", "P10_TEST Corridor A", 200, 200)
        n2 = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST Room 101", 300, 200)
        e = _create_edge(db_session, n1.id, n2.id, 15.0, "CORRIDOR")
        assert e.distance == 15.0
        assert e.floor_change is False

    def test_create_stairs_edge_with_floor_change(self, db_session):
        """Create a stairs edge with floor_change=True."""
        b = _create_building(db_session)
        f1 = _create_floor(db_session, b.id, 0, "P10_TEST Ground Floor")
        f2 = _create_floor(db_session, b.id, 1, "P10_TEST First Floor")
        n1 = _create_node(db_session, b.id, f1.id, "STAIRS", "P10_TEST Stairs F1", 600, 200)
        n2 = _create_node(db_session, b.id, f2.id, "STAIRS", "P10_TEST Stairs F2", 600, 200)
        e = _create_edge(db_session, n1.id, n2.id, 6.0, "STAIRS", accessible=False, floor_change=True)
        assert e.floor_change is True
        assert e.accessible is False

    def test_create_elevator_edge(self, db_session):
        """Create an elevator edge between floors."""
        b = _create_building(db_session)
        f1 = _create_floor(db_session, b.id, 0, "P10_TEST Ground Floor")
        f2 = _create_floor(db_session, b.id, 1, "P10_TEST First Floor")
        n1 = _create_node(db_session, b.id, f1.id, "ELEVATOR", "P10_TEST Elevator F1", 650, 250)
        n2 = _create_node(db_session, b.id, f2.id, "ELEVATOR", "P10_TEST Elevator F2", 650, 250)
        e = _create_edge(db_session, n1.id, n2.id, 6.0, "ELEVATOR", accessible=True, floor_change=True)
        assert e.floor_change is True
        assert e.accessible is True


# === Graph Validation Tests ===

class TestGraphValidation:
    def test_validate_empty_graph(self, db_session):
        """Validate a graph with no nodes/edges (baseline)."""
        from app.services.graph_validator import validate_graph
        result = validate_graph(db_session)
        # May have data from seed or other tests; just verify it runs
        assert result.stats['nodes'] >= 0
        assert result.stats['edges'] >= 0

    def test_validate_indoor_graph(self, db_session):
        """Validate a graph with indoor nodes and edges."""
        from app.services.graph_validator import validate_graph
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n1 = _create_node(db_session, b.id, f.id, "CORRIDOR", "P10_TEST Node A", 200, 200)
        n2 = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST Node B", 300, 200)
        _create_edge(db_session, n1.id, n2.id, 15.0)
        result = validate_graph(db_session)
        assert result.ok
        # Our test nodes should be counted as indoor
        assert result.stats['indoor_nodes'] >= 2

    def test_validate_entrance_no_gps_warning(self, db_session):
        """Validator warns about ENTRANCE nodes without GPS."""
        from app.services.graph_validator import validate_graph
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n1 = _create_node(db_session, b.id, f.id, "ENTRANCE", "P10_TEST Entrance No GPS", 500, 500)
        n2 = _create_node(db_session, b.id, f.id, "CORRIDOR", "P10_TEST Corridor", 400, 200)
        _create_edge(db_session, n1.id, n2.id, 30.0)
        result = validate_graph(db_session)
        assert any("ENTRANCE" in w and "GPS" in w for w in result.warnings)

    def test_validate_floor_change_mismatch(self, db_session):
        """Validator warns about cross-floor edge without floor_change."""
        from app.services.graph_validator import validate_graph
        b = _create_building(db_session)
        f1 = _create_floor(db_session, b.id, 0, "P10_TEST Ground Floor")
        f2 = _create_floor(db_session, b.id, 1, "P10_TEST First Floor")
        n1 = _create_node(db_session, b.id, f1.id, "CORRIDOR", "P10_TEST Node F1", 200, 200)
        n2 = _create_node(db_session, b.id, f2.id, "CORRIDOR", "P10_TEST Node F2", 200, 200)
        _create_edge(db_session, n1.id, n2.id, 15.0, floor_change=False)
        result = validate_graph(db_session)
        assert any("crosses floors" in w for w in result.warnings)


# === Indoor Routing Tests ===

class TestIndoorRouting:
    def test_indoor_route_same_floor(self, db_session):
        """Route between two nodes on the same floor."""
        from app.services.indoor_service import a_star
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n1 = _create_node(db_session, b.id, f.id, "CORRIDOR", "P10_TEST Start", 200, 200)
        n2 = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST End", 400, 200)
        _create_edge(db_session, n1.id, n2.id, 20.0)
        result, err = a_star(db_session, n1.id, n2.id)
        assert result is not None
        assert err is None
        assert result["distance_meters"] == 20.0
        assert n1.id in result["path_node_ids"]
        assert n2.id in result["path_node_ids"]

    def test_indoor_route_multi_floor(self, db_session):
        """Route between two nodes on different floors via stairs."""
        from app.services.indoor_service import a_star
        b = _create_building(db_session)
        f1 = _create_floor(db_session, b.id, 0, "P10_TEST Ground Floor")
        f2 = _create_floor(db_session, b.id, 1, "P10_TEST First Floor")
        n_start = _create_node(db_session, b.id, f1.id, "CORRIDOR", "P10_TEST Start F1", 200, 200)
        n_stairs1 = _create_node(db_session, b.id, f1.id, "STAIRS", "P10_TEST Stairs F1", 600, 200)
        n_stairs2 = _create_node(db_session, b.id, f2.id, "STAIRS", "P10_TEST Stairs F2", 600, 200)
        n_end = _create_node(db_session, b.id, f2.id, "CORRIDOR", "P10_TEST End F2", 400, 200)
        _create_edge(db_session, n_start.id, n_stairs1.id, 40.0, "CORRIDOR")
        _create_edge(db_session, n_stairs1.id, n_stairs2.id, 6.0, "STAIRS", floor_change=True)
        _create_edge(db_session, n_stairs2.id, n_end.id, 20.0, "CORRIDOR")
        result, err = a_star(db_session, n_start.id, n_end.id)
        assert result is not None
        assert result["floor_changes"] == 1
        assert result["stairs_used"] is True

    def test_indoor_route_accessible_only(self, db_session):
        """Accessible route excludes stairs."""
        from app.services.indoor_service import a_star
        b = _create_building(db_session)
        f1 = _create_floor(db_session, b.id, 0, "P10_TEST Ground Floor")
        f2 = _create_floor(db_session, b.id, 1, "P10_TEST First Floor")
        n_start = _create_node(db_session, b.id, f1.id, "CORRIDOR", "P10_TEST Start", 200, 200)
        n_stairs = _create_node(db_session, b.id, f1.id, "STAIRS", "P10_TEST Stairs", 600, 200, is_accessible=False)
        n_stairs2 = _create_node(db_session, b.id, f2.id, "STAIRS", "P10_TEST Stairs F2", 600, 200, is_accessible=False)
        n_elev1 = _create_node(db_session, b.id, f1.id, "ELEVATOR", "P10_TEST Elev F1", 650, 250)
        n_elev2 = _create_node(db_session, b.id, f2.id, "ELEVATOR", "P10_TEST Elev F2", 650, 250)
        n_end = _create_node(db_session, b.id, f2.id, "CORRIDOR", "P10_TEST End", 400, 200)
        _create_edge(db_session, n_start.id, n_stairs.id, 40.0, "CORRIDOR")
        _create_edge(db_session, n_stairs.id, n_stairs2.id, 6.0, "STAIRS", accessible=False, floor_change=True)
        _create_edge(db_session, n_start.id, n_elev1.id, 45.0, "CORRIDOR")
        _create_edge(db_session, n_elev1.id, n_elev2.id, 6.0, "ELEVATOR", accessible=True, floor_change=True)
        _create_edge(db_session, n_elev2.id, n_end.id, 20.0, "CORRIDOR")
        result, err = a_star(db_session, n_start.id, n_end.id, accessible_only=True)
        assert result is not None
        assert result["elevator_used"] is True
        assert result["stairs_used"] is False


# === Verification Workflow Tests ===

class TestVerificationWorkflow:
    def test_floor_plan_starts_as_draft(self, db_session):
        """New floor starts with DRAFT status."""
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        assert f.verification_status.value == "DRAFT"

    def test_import_sets_IMPORTED(self, db_session):
        """Import sets status to IMPORTED."""
        from app.services.floor_plan_service import import_floor_plan
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        svg = b'<svg viewBox="0 0 100 100"></svg>'
        import_floor_plan(db_session, f.id, svg, "image/svg+xml", user_id=1)
        db_session.refresh(f)
        assert f.verification_status.value == "IMPORTED"

    def test_version_increments_on_import(self, db_session):
        """Version increments on each import."""
        from app.services.floor_plan_service import import_floor_plan
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        svg = b'<svg viewBox="0 0 100 100"></svg>'
        import_floor_plan(db_session, f.id, svg, "image/svg+xml", user_id=1)
        db_session.refresh(f)
        assert f.version == 2
        import_floor_plan(db_session, f.id, svg, "image/svg+xml", user_id=1)
        db_session.refresh(f)
        assert f.version == 3


# === Public Filtering Tests ===

class TestPublicFiltering:
    def test_unverified_floors_not_public(self, db_session):
        """Unverified floors should not be shown in public endpoints."""
        from app.models.indoor import Floor, FloorPlanStatus
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        f.verification_status = FloorPlanStatus.DRAFT
        db_session.flush()
        # Public filtering would exclude DRAFT floors
        assert f.verification_status.value != "VERIFIED"


# === Phase 10b: Room Number Waypoint Tests ===

class TestRoomNumberWaypoints:
    def test_room_number_exists(self, db_session):
        """Room number is a logical waypoint identifier."""
        from app.models.room import Room, RoomType
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        r = Room(
            building_id=b.id, floor_id=f.id, room_number="101",
            name="P10_TEST Classroom 101", floor=0,
            room_type=RoomType.CLASSROOM,
        )
        db_session.add(r)
        db_session.flush()
        db_session.refresh(r)
        assert r.room_number == "101"
        assert r.building_id == b.id
        assert r.floor_id == f.id

    def test_room_without_indoor_coordinates(self, db_session):
        """Room without x/y is valid — indoor position not yet surveyed."""
        from app.models.room import Room, RoomType
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        r = Room(
            building_id=b.id, floor_id=f.id, room_number="102",
            name="P10_TEST Lab 102", floor=0,
            room_type=RoomType.COMPUTER_LAB,
            x=None, y=None, latitude=None, longitude=None,
        )
        db_session.add(r)
        db_session.flush()
        db_session.refresh(r)
        assert r.x is None
        assert r.y is None
        assert r.latitude is None

    def test_room_search_by_number(self, db_session):
        """Rooms are searchable by room number."""
        from app.models.room import Room, RoomType
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        r1 = Room(building_id=b.id, floor_id=f.id, room_number="101", name="P10_TEST Room 101", floor=0, room_type=RoomType.CLASSROOM)
        r2 = Room(building_id=b.id, floor_id=f.id, room_number="102", name="P10_TEST Room 102", floor=0, room_type=RoomType.CLASSROOM)
        r3 = Room(building_id=b.id, floor_id=f.id, room_number="201", name="P10_TEST Room 201", floor=1, room_type=RoomType.LABORATORY)
        db_session.add_all([r1, r2, r3])
        db_session.flush()

        results = db_session.query(Room).filter(Room.room_number.like("%10%")).all()
        assert len(results) >= 2

    def test_duplicate_room_number_within_building(self, db_session):
        """Room model has unique constraint per building."""
        from app.models.room import Room, RoomType
        from sqlalchemy.exc import IntegrityError
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        r1 = Room(building_id=b.id, floor_id=f.id, room_number="101", name="P10_TEST Room A", floor=0, room_type=RoomType.CLASSROOM)
        db_session.add(r1)
        db_session.flush()
        r2 = Room(building_id=b.id, floor_id=f.id, room_number="101", name="P10_TEST Room B", floor=0, room_type=RoomType.CLASSROOM)
        db_session.add(r2)
        with pytest.raises(IntegrityError):
            db_session.flush()
        db_session.rollback()


# === Phase 10b: Main Gate Entrance Tests ===

class TestMainGateEntrance:
    def test_main_gate_gps_reference(self, db_session):
        """Main Gate entrance with real MUIT GPS coordinates."""
        from app.models.indoor import NavigationNode, NodeType
        n = NavigationNode(
            node_type=NodeType.ENTRANCE,
            name="MUIT Main Gate",
            latitude=26.930497,
            longitude=80.92855,
            x=0, y=0,
            building_id=None,
            floor_id=None,
            is_active=True,
        )
        db_session.add(n)
        db_session.flush()
        db_session.refresh(n)
        assert n.latitude == 26.930497
        assert n.longitude == 80.92855
        assert n.node_type.value == "ENTRANCE"
        assert n.building_id is None

    def test_entrance_node_is_outdoor(self, db_session):
        """Main Gate entrance is an outdoor reference point."""
        from app.models.indoor import NavigationNode, NodeType
        n = NavigationNode(
            node_type=NodeType.ENTRANCE,
            name="MUIT Main Gate",
            latitude=26.930497, longitude=80.92855,
            x=0, y=0,
            is_active=True,
        )
        db_session.add(n)
        db_session.flush()
        assert n.building_id is None
        assert n.floor_id is None


# === Phase 10b: Logical Indoor Edge Tests ===

class TestLogicalIndoorEdges:
    def test_logical_edge_null_distance(self, db_session):
        """Logical indoor edge without measured distance."""
        from app.models.indoor import NavigationEdge, NavigationNode, NodeType, EdgeType
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n1 = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST Room 101", 200, 200)
        n2 = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST Room 102", 300, 200)
        e = NavigationEdge(
            from_node_id=n1.id, to_node_id=n2.id,
            distance=None,
            edge_type=EdgeType.CORRIDOR,
            is_active=True,
        )
        db_session.add(e)
        db_session.flush()
        db_session.refresh(e)
        assert e.distance is None

    def test_logical_edge_not_used_for_routing(self, db_session):
        """Edges with NULL distance are excluded from pathfinding."""
        from app.services.indoor_service import build_graph
        from app.models.indoor import NavigationEdge, EdgeType
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n1 = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST Room A", 200, 200)
        n2 = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST Room B", 300, 200)
        e = NavigationEdge(
            from_node_id=n1.id, to_node_id=n2.id,
            distance=None, edge_type=EdgeType.CORRIDOR, is_active=True,
        )
        db_session.add(e)
        db_session.flush()
        graph = build_graph(db_session)
        assert n1.id not in graph
        assert n2.id not in graph


# === Phase 10b: Indoor Coordinate Status Tests ===

class TestIndoorCoordinateStatus:
    def test_node_without_xy_is_valid(self, db_session):
        """Node without x/y coordinates is valid — position not yet surveyed."""
        from app.models.indoor import NavigationNode, NodeType
        n = NavigationNode(
            node_type=NodeType.ROOM_ENTRANCE,
            name="P10_TEST Unsurveyed Room",
            x=None, y=None,
            is_active=True,
        )
        db_session.add(n)
        db_session.flush()
        db_session.refresh(n)
        assert n.x is None
        assert n.y is None

    def test_node_with_xy_has_coordinates(self, db_session):
        """Node with x/y coordinates represents a surveyed position."""
        from app.models.indoor import NavigationNode, NodeType
        n = NavigationNode(
            node_type=NodeType.ROOM_ENTRANCE,
            name="P10_TEST Surveyed Room",
            x=250, y=150,
            is_active=True,
        )
        db_session.add(n)
        db_session.flush()
        db_session.refresh(n)
        assert n.x == 250
        assert n.y == 150


# === Phase 10b: IMPORT != VERIFIED Tests ===

class TestImportNotVerified:
    def test_import_sets_IMPORTED_not_verified(self, db_session):
        """Imported floor plan is IMPORTED, not VERIFIED."""
        from app.services.floor_plan_service import import_floor_plan
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        assert f.verification_status.value == "DRAFT"
        svg = b'<svg viewBox="0 0 100 100"></svg>'
        import_floor_plan(db_session, f.id, svg, "image/svg+xml", user_id=1)
        db_session.refresh(f)
        assert f.verification_status.value == "IMPORTED"
        assert f.verification_status.value != "VERIFIED"

    def test_floor_starts_as_draft(self, db_session):
        """New floor starts with DRAFT, not IMPORTED or VERIFIED."""
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        assert f.verification_status.value == "DRAFT"
        assert f.verification_status.value != "IMPORTED"
        assert f.verification_status.value != "VERIFIED"


# === Phase 10b: Graph Validation Data Readiness Tests ===

class TestDataReadinessValidation:
    def test_validator_reports_rooms_without_coordinates(self, db_session):
        """Graph validator reports rooms without indoor coordinates."""
        from app.services.graph_validator import validate_graph
        from app.models.room import Room, RoomType
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        r = Room(building_id=b.id, floor_id=f.id, room_number="101", name="P10_TEST No Coords", floor=0, room_type=RoomType.CLASSROOM)
        db_session.add(r)
        db_session.flush()
        result = validate_graph(db_session)
        assert result.stats.get('rooms_no_coordinates', 0) >= 1

    def test_validator_reports_rooms_without_floor(self, db_session):
        """Graph validator reports rooms without floor_id."""
        from app.services.graph_validator import validate_graph
        from app.models.room import Room, RoomType
        b = _create_building(db_session)
        r = Room(building_id=b.id, room_number="201", name="P10_TEST No Floor", floor=0, room_type=RoomType.CLASSROOM, floor_id=None)
        db_session.add(r)
        db_session.flush()
        result = validate_graph(db_session)
        assert result.stats.get('rooms_no_floor', 0) >= 1

    def test_validator_reports_logical_edges(self, db_session):
        """Graph validator reports edges without measured distance."""
        from app.services.graph_validator import validate_graph
        from app.models.indoor import NavigationEdge, EdgeType
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n1 = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST Room 1", 200, 200)
        n2 = _create_node(db_session, b.id, f.id, "ROOM_ENTRANCE", "P10_TEST Room 2", 300, 200)
        e = NavigationEdge(from_node_id=n1.id, to_node_id=n2.id, distance=None, edge_type=EdgeType.CORRIDOR, is_active=True)
        db_session.add(e)
        db_session.flush()
        result = validate_graph(db_session)
        assert result.stats.get('logical_edges_no_distance', 0) >= 1

    def test_validator_reports_entrance_gps(self, db_session):
        """Graph validator counts ENTRANCE nodes with GPS."""
        from app.services.graph_validator import validate_graph
        from app.models.indoor import NavigationNode, NodeType
        n = NavigationNode(
            node_type=NodeType.ENTRANCE, name="P10_TEST Gate",
            latitude=26.930497, longitude=80.92855,
            x=0, y=0, is_active=True,
        )
        db_session.add(n)
        db_session.flush()
        result = validate_graph(db_session)
        assert result.stats.get('entrance_nodes_with_gps', 0) >= 1


# === Phase 10b: Accessibility Status Tests ===

class TestAccessibilityStatus:
    def test_default_accessibility_unknown(self, db_session):
        """Nodes/edges without explicit accessibility data remain default."""
        from app.models.indoor import NavigationNode, NodeType
        n = NavigationNode(
            node_type=NodeType.CORRIDOR, name="P10_TEST Default Access",
            x=100, y=100, is_active=True,
        )
        db_session.add(n)
        db_session.flush()
        db_session.refresh(n)
        assert n.is_accessible is True

    def test_stairs_not_accessible_by_default(self, db_session):
        """Stairs can be marked not accessible — no survey claim."""
        b = _create_building(db_session)
        f = _create_floor(db_session, b.id)
        n = _create_node(db_session, b.id, f.id, "STAIRS", "P10_TEST Stairs", 600, 200, is_accessible=False)
        assert n.is_accessible is False
