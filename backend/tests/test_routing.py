"""Phase 6: Backend tests for navigation graph routing."""
import pytest
from tests.conftest import client, db_session  # noqa: F401
from app.models.indoor import NavigationNode, NavigationEdge, NodeType, EdgeType
from app.models.location import Location


@pytest.fixture(scope="module", autouse=True)
def seed_routing_data(TestingSessionLocal):
    """Seed minimal test data for routing tests."""
    db = TestingSessionLocal()
    n1 = NavigationNode(latitude=26.9300, longitude=80.9280, x=0, y=0, node_type=NodeType.OTHER, name="Test Node A", is_active=True)
    n2 = NavigationNode(latitude=26.9301, longitude=80.9281, x=10, y=10, node_type=NodeType.OTHER, name="Test Node B", is_active=True)
    n3 = NavigationNode(latitude=26.9302, longitude=80.9282, x=20, y=20, node_type=NodeType.OTHER, name="Test Node C", is_active=True)
    n4 = NavigationNode(latitude=26.9303, longitude=80.9283, x=30, y=30, node_type=NodeType.OTHER, name="Test Node D", is_active=True)
    db.add_all([n1, n2, n3, n4])
    db.flush()

    e1 = NavigationEdge(from_node_id=n1.id, to_node_id=n2.id, distance=15.0, estimated_time=10.7, edge_type=EdgeType.OUTDOOR, accessible=True, is_active=True)
    e2 = NavigationEdge(from_node_id=n2.id, to_node_id=n3.id, distance=20.0, estimated_time=14.3, edge_type=EdgeType.OUTDOOR, accessible=True, is_active=True)
    e3 = NavigationEdge(from_node_id=n3.id, to_node_id=n4.id, distance=25.0, estimated_time=17.9, edge_type=EdgeType.OUTDOOR, accessible=True, is_active=True)
    db.add_all([e1, e2, e3])

    loc1 = Location(name="R6 Test Location A", latitude=26.9300, longitude=80.9280, is_active=True)
    loc2 = Location(name="R6 Test Location D", latitude=26.9303, longitude=80.9283, is_active=True)
    loc3 = Location(name="R6 Test Location No Node", latitude=26.9400, longitude=80.9400, is_active=True)
    db.add_all([loc1, loc2, loc3])
    db.commit()
    db.close()
    return True


def _get_test_locations():
    """Get test location IDs from a fresh session."""
    from app.db.database import SessionLocal
    db = SessionLocal()
    locs = db.query(Location).filter(Location.name.like("R6 Test Location%")).order_by(Location.id).all()
    ids = [l.id for l in locs]
    db.close()
    return ids


class TestGraphRouteEndpoint:
    def test_valid_route(self, client, seed_routing_data):
        loc_ids = _get_test_locations()
        resp = client.post("/api/v1/navigation/graph-route", json={
            "origin_location_id": loc_ids[0],
            "destination_location_id": loc_ids[1],
            "algorithm": "astar"
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert data["distance_meters"] > 0
        assert len(data["path_node_ids"]) >= 2
        assert len(data["path_coordinates"]) >= 2
        assert len(data["steps"]) >= 1

    def test_dijkstra_algorithm(self, client, seed_routing_data):
        loc_ids = _get_test_locations()
        resp = client.post("/api/v1/navigation/graph-route", json={
            "origin_location_id": loc_ids[0],
            "destination_location_id": loc_ids[1],
            "algorithm": "dijkstra"
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert data["algorithm"] == "dijkstra"

    def test_same_origin_destination(self, client, seed_routing_data):
        loc_ids = _get_test_locations()
        resp = client.post("/api/v1/navigation/graph-route", json={
            "origin_location_id": loc_ids[0],
            "destination_location_id": loc_ids[0],
        })
        assert resp.status_code == 400

    def test_invalid_origin_location(self, client, seed_routing_data):
        resp = client.post("/api/v1/navigation/graph-route", json={
            "origin_location_id": 99999,
            "destination_location_id": 1,
        })
        assert resp.status_code == 404

    def test_invalid_destination_location(self, client, seed_routing_data):
        resp = client.post("/api/v1/navigation/graph-route", json={
            "origin_location_id": 1,
            "destination_location_id": 99999,
        })
        assert resp.status_code == 404

    def test_location_without_node(self, client, seed_routing_data):
        loc_ids = _get_test_locations()
        resp = client.post("/api/v1/navigation/graph-route", json={
            "origin_location_id": loc_ids[0],
            "destination_location_id": loc_ids[2],
        })
        assert resp.status_code == 404

    def test_response_fields(self, client, seed_routing_data):
        loc_ids = _get_test_locations()
        resp = client.post("/api/v1/navigation/graph-route", json={
            "origin_location_id": loc_ids[0],
            "destination_location_id": loc_ids[1],
        })
        data = resp.json()
        assert "origin_location_name" in data
        assert "destination_location_name" in data
        assert "path_node_ids" in data
        assert "path_coordinates" in data
        assert "steps" in data
        assert "distance_meters" in data
        assert "duration_seconds" in data

    def test_path_ordered(self, client, seed_routing_data):
        loc_ids = _get_test_locations()
        resp = client.post("/api/v1/navigation/graph-route", json={
            "origin_location_id": loc_ids[0],
            "destination_location_id": loc_ids[1],
        })
        data = resp.json()
        assert data["path_node_ids"][0] != data["path_node_ids"][-1]
        for i, step in enumerate(data["steps"]):
            assert step["from_node_id"] == data["path_node_ids"][i]
            assert step["to_node_id"] == data["path_node_ids"][i + 1]


class TestPathfindingValidation:
    def test_a_star_invalid_node_type(self, db_session):
        from app.services.indoor_service import a_star
        result, err = a_star(db_session, "not_int", 1)
        assert result is None
        assert "integers" in err

    def test_a_star_negative_node(self, db_session):
        from app.services.indoor_service import a_star
        result, err = a_star(db_session, -1, 1)
        assert result is None
        assert "positive" in err

    def test_a_star_nonexistent_node(self, db_session):
        from app.services.indoor_service import a_star
        result, err = a_star(db_session, 1, 99999)
        assert result is None
        assert "not found" in err

    def test_dijkstra_nonexistent_node(self, db_session):
        from app.services.indoor_service import dijkstra
        result, err = dijkstra(db_session, 1, 99999)
        assert result is None
        assert "not found" in err


class TestGraphValidator:
    def test_validate_graph_passes(self, db_session):
        from app.services.graph_validator import validate_graph
        result = validate_graph(db_session)
        assert result.ok
        assert result.stats["nodes"] > 0
        assert result.stats["edges"] > 0
        assert result.stats["components"] >= 1

    def test_validate_no_orphans(self, db_session):
        from app.services.graph_validator import validate_graph
        result = validate_graph(db_session)
        assert result.stats["orphan_nodes"] == 0
        assert result.stats["self_loops"] == 0
        assert result.stats["duplicate_edges"] == 0
        assert result.stats["invalid_refs"] == 0

    def test_all_locations_mapped(self, db_session):
        from app.services.graph_validator import validate_graph
        result = validate_graph(db_session)
        # In test DB, 2 of 3 test locations have matching nodes
        assert result.stats["locations_mapped"] >= 2
        assert result.stats["locations_total"] >= 3
