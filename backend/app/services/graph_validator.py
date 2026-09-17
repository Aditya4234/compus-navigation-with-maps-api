"""Graph validation utility for navigation graph integrity checks."""
import math
from typing import List, Dict, Set, Tuple, Optional
from collections import defaultdict
from sqlalchemy.orm import Session
from app.models.indoor import NavigationNode, NavigationEdge


class ValidationResult:
    def __init__(self):
        self.errors: List[str] = []
        self.warnings: List[str] = []
        self.stats: Dict[str, int] = {}

    def error(self, msg: str):
        self.errors.append(msg)

    def warning(self, msg: str):
        self.warnings.append(msg)

    @property
    def ok(self) -> bool:
        return len(self.errors) == 0

    def summary(self) -> str:
        lines = []
        lines.append(f"Nodes: {self.stats.get('nodes', 0)}")
        lines.append(f"Edges: {self.stats.get('edges', 0)}")
        lines.append(f"Connected components: {self.stats.get('components', 0)}")
        lines.append(f"Orphan nodes: {self.stats.get('orphan_nodes', 0)}")
        lines.append(f"Self-loop edges: {self.stats.get('self_loops', 0)}")
        lines.append(f"Duplicate edges: {self.stats.get('duplicate_edges', 0)}")
        lines.append(f"Invalid FK refs: {self.stats.get('invalid_refs', 0)}")
        lines.append(f"Zero/neg distance: {self.stats.get('bad_distance', 0)}")
        lines.append(f"Locations mapped: {self.stats.get('locations_mapped', 0)}/{self.stats.get('locations_total', 0)}")
        if self.errors:
            lines.append(f"\nERRORS ({len(self.errors)}):")
            for e in self.errors:
                lines.append(f"  [ERROR] {e}")
        if self.warnings:
            lines.append(f"\nWARNINGS ({len(self.warnings)}):")
            for w in self.warnings:
                lines.append(f"  [WARN] {w}")
        lines.append(f"\nResult: {'PASS' if self.ok else 'FAIL'}")
        return "\n".join(lines)


def validate_graph(db: Session) -> ValidationResult:
    """Run full graph validation. Returns ValidationResult with errors/warnings."""
    result = ValidationResult()

    nodes = db.query(NavigationNode).filter(NavigationNode.is_active == True).all()
    edges = db.query(NavigationEdge).filter(NavigationEdge.is_active == True).all()
    node_ids = {n.id for n in nodes}
    nodes_by_id = {n.id: n for n in nodes}

    result.stats['nodes'] = len(nodes)
    result.stats['edges'] = len(edges)

    # Self-loops
    self_loops = [e for e in edges if e.from_node_id == e.to_node_id]
    result.stats['self_loops'] = len(self_loops)
    for e in self_loops:
        result.error(f"Self-loop edge {e.id}: node {e.from_node_id}")

    # Invalid foreign keys
    invalid_from = [e for e in edges if e.from_node_id not in node_ids]
    invalid_to = [e for e in edges if e.to_node_id not in node_ids]
    result.stats['invalid_refs'] = len(invalid_from) + len(invalid_to)
    for e in invalid_from:
        result.error(f"Edge {e.id}: from_node_id {e.from_node_id} not in navigation_nodes")
    for e in invalid_to:
        result.error(f"Edge {e.id}: to_node_id {e.to_node_id} not in navigation_nodes")

    # Zero/negative distances (only check edges that have a distance value)
    bad_dist = [e for e in edges if e.distance is not None and e.distance <= 0]
    result.stats['bad_distance'] = len(bad_dist)
    for e in bad_dist:
        result.error(f"Edge {e.id}: distance {e.distance} is zero or negative")

    # Orphan nodes (no edges at all — including logical edges with NULL distance)
    nodes_with_edges = set()
    for e in edges:
        nodes_with_edges.add(e.from_node_id)
        nodes_with_edges.add(e.to_node_id)
    orphan_nodes = [n for n in nodes if n.id not in nodes_with_edges]
    result.stats['orphan_nodes'] = len(orphan_nodes)
    for n in orphan_nodes:
        result.warning(f"Orphan node {n.id}: {n.name} ({n.latitude}, {n.longitude})")

    # Duplicate edges (same unordered node pair)
    edge_pairs = defaultdict(list)
    for e in edges:
        key = tuple(sorted([e.from_node_id, e.to_node_id]))
        edge_pairs[key].append(e)
    dupes = {k: v for k, v in edge_pairs.items() if len(v) > 1}
    result.stats['duplicate_edges'] = sum(len(v) - 1 for v in dupes.values())
    for pair, elist in dupes.items():
        result.warning(f"Duplicate edges between nodes {pair}: {len(elist)} edges (IDs: {[e.id for e in elist]})")

    # Connected components (BFS on undirected graph)
    adj = defaultdict(set)
    for e in edges:
        adj[e.from_node_id].add(e.to_node_id)
        adj[e.to_node_id].add(e.from_node_id)
    visited = set()
    components = []
    for nid in node_ids:
        if nid not in visited:
            comp = []
            stack = [nid]
            while stack:
                cur = stack.pop()
                if cur in visited:
                    continue
                visited.add(cur)
                comp.append(cur)
                for nb in adj[cur]:
                    if nb not in visited:
                        stack.append(nb)
            components.append(sorted(comp))
    result.stats['components'] = len(components)
    if len(components) > 1:
        sizes = [len(c) for c in components]
        result.warning(f"Graph has {len(components)} disconnected components (sizes: {sizes})")

    # Invalid coordinates
    for n in nodes:
        if n.latitude is not None and not (-90 <= n.latitude <= 90):
            result.error(f"Node {n.id}: invalid latitude {n.latitude}")
        if n.longitude is not None and not (-180 <= n.longitude <= 180):
            result.error(f"Node {n.id}: invalid longitude {n.longitude}")

    # Location-node mapping
    from app.models.location import Location
    locations = db.query(Location).filter(Location.is_active == True).all()
    result.stats['locations_total'] = len(locations)
    node_coords = set()
    for n in nodes:
        if n.latitude is not None and n.longitude is not None:
            node_coords.add((round(n.latitude, 6), round(n.longitude, 6)))
    mapped = 0
    for l in locations:
        if l.latitude is not None and l.longitude is not None:
            key = (round(l.latitude, 6), round(l.longitude, 6))
            if key in node_coords:
                mapped += 1
    result.stats['locations_mapped'] = mapped
    if mapped < len(locations):
        result.warning(f"{len(locations) - mapped} locations have no matching navigation node")

    # Phase 10: Indoor-specific validation
    from app.models.indoor import Floor, Campus
    from app.models.building import Building

    # Indoor node statistics
    indoor_nodes = [n for n in nodes if n.building_id is not None]
    outdoor_nodes = [n for n in nodes if n.building_id is None]
    result.stats['indoor_nodes'] = len(indoor_nodes)
    result.stats['outdoor_nodes'] = len(outdoor_nodes)

    # Indoor node floor coverage
    indoor_no_floor = [n for n in indoor_nodes if n.floor_id is None]
    if indoor_no_floor:
        result.warning(f"{len(indoor_no_floor)} indoor nodes have no floor_id")

    # Orphan indoor nodes (indoor node with no edges connecting to same-building nodes)
    for n in indoor_nodes:
        building_edges = [e for e in edges if (e.from_node_id == n.id or e.to_node_id == n.id)]
        same_building = []
        for e in building_edges:
            other_id = e.to_node_id if e.from_node_id == n.id else e.from_node_id
            other = nodes_by_id.get(other_id)
            if other and other.building_id == n.building_id:
                same_building.append(e)
        if not same_building and n.node_type.value != "ENTRANCE":
            result.warning(f"Indoor node {n.id} ({n.name}) has no edges to same-building nodes")

    # Cross-floor edges without transition semantics
    for e in edges:
        from_node = nodes_by_id.get(e.from_node_id)
        to_node = nodes_by_id.get(e.to_node_id)
        if from_node and to_node:
            if from_node.floor_id != to_node.floor_id and not e.floor_change:
                result.warning(f"Edge {e.id} crosses floors ({from_node.floor_id} -> {to_node.floor_id}) but floor_change=False")
            if e.floor_change and e.edge_type and e.edge_type.value not in ("STAIRS", "ELEVATOR", "RAMP"):
                result.warning(f"Edge {e.id} has floor_change=True but edge_type={e.edge_type.value} (expected STAIRS/ELEVATOR/RAMP)")

    # ENTRANCE nodes without GPS coordinates
    entrance_nodes = [n for n in nodes if n.node_type and n.node_type.value == "ENTRANCE"]
    entrance_no_gps = [n for n in entrance_nodes if n.latitude is None or n.longitude is None]
    if entrance_no_gps:
        result.warning(f"{len(entrance_no_gps)} ENTRANCE nodes have no GPS coordinates")

    # Room nodes without room_id
    room_entrance_nodes = [n for n in nodes if n.node_type and n.node_type.value == "ROOM_ENTRANCE"]
    room_no_link = [n for n in room_entrance_nodes if n.room_id is None]
    if room_no_link:
        result.warning(f"{len(room_no_link)} ROOM_ENTRANCE nodes have no room_id link")

    # Floor statistics
    floors = db.query(Floor).all()
    result.stats['floors_total'] = len(floors)
    floors_with_plan = [f for f in floors if f.floor_plan_storage_key or f.svg_data]
    result.stats['floors_with_plan'] = len(floors_with_plan)

    # Building statistics
    buildings = db.query(Building).filter(Building.is_active == True).all()
    result.stats['buildings_total'] = len(buildings)

    # Campus statistics
    campuses = db.query(Campus).filter(Campus.is_active == True).all()
    result.stats['campuses_total'] = len(campuses)

    # Phase 10b: Room waypoint validation
    from app.models.room import Room

    # Rooms without floor assignment
    rooms = db.query(Room).filter(Room.building_id.isnot(None)).all()
    rooms_no_floor = [r for r in rooms if r.floor_id is None]
    result.stats['rooms_total'] = len(rooms)
    result.stats['rooms_no_floor'] = len(rooms_no_floor)
    if rooms_no_floor:
        result.warning(f"{len(rooms_no_floor)} rooms have no floor_id assignment: {[r.room_number for r in rooms_no_floor]}")

    # Rooms without indoor coordinates (x/y)
    rooms_no_xy = [r for r in rooms if r.x is None or r.y is None]
    result.stats['rooms_no_coordinates'] = len(rooms_no_xy)
    if rooms_no_xy:
        result.warning(f"{len(rooms_no_xy)} rooms have no indoor x/y coordinates (indoor position not yet surveyed): {[r.room_number for r in rooms_no_xy]}")

    # Duplicate room numbers within same building/floor
    from collections import Counter
    room_keys = [(r.building_id, r.floor_id, r.room_number) for r in rooms]
    room_counts = Counter(room_keys)
    dupes = {k: v for k, v in room_counts.items() if v > 1}
    result.stats['duplicate_room_numbers'] = len(dupes)
    if dupes:
        for (bid, fid, rnum), count in dupes.items():
            result.error(f"Duplicate room number '{rnum}' in building {bid} floor {fid}: {count} records")

    # Indoor edges without measured distance (logical edges)
    logical_edges = [e for e in edges if e.distance is None]
    result.stats['logical_edges_no_distance'] = len(logical_edges)
    if logical_edges:
        result.warning(f"{len(logical_edges)} indoor edges have no measured distance (logical connectivity only)")

    # Indoor waypoints without physical coordinates
    indoor_nodes_no_coords = [n for n in indoor_nodes if n.latitude is None and n.longitude is None and (n.x is None or n.y is None)]
    result.stats['indoor_nodes_no_coordinates'] = len(indoor_nodes_no_coords)

    # Missing calibration data on floors
    floors_needing_calibration = [f for f in floors if f.calibration_data is None and not f.svg_data and not f.floor_plan_storage_key]
    result.stats['floors_no_calibration'] = len(floors_needing_calibration)

    # Outdoor/indoor transition: ENTRANCE nodes
    entrance_nodes_with_gps = [n for n in entrance_nodes if n.latitude is not None and n.longitude is not None]
    result.stats['entrance_nodes_with_gps'] = len(entrance_nodes_with_gps)
    result.stats['entrance_nodes_total'] = len(entrance_nodes)

    # =====================================================
    # PHASE 11: Indoor Data Quality Checks
    # =====================================================

    try:
        from app.models.indoor import CalibrationPoint
        all_calibration_points = db.query(CalibrationPoint).filter(CalibrationPoint.is_active == True).all()
    except Exception:
        all_calibration_points = []

    result.stats['calibration_points_total'] = len(all_calibration_points)

    # Per-floor calibration status
    floors_with_calibration = {}
    for cp in all_calibration_points:
        if cp.floor_id not in floors_with_calibration:
            floors_with_calibration[cp.floor_id] = []
        floors_with_calibration[cp.floor_id].append(cp)

    floors_calibration_complete = 0
    floors_calibration_incomplete = 0
    for f in floors:
        cps = floors_with_calibration.get(f.id, [])
        if len(cps) >= 2:
            floors_calibration_complete += 1
        else:
            floors_calibration_incomplete += 1

    result.stats['floors_calibration_complete'] = floors_calibration_complete
    result.stats['floors_calibration_incomplete'] = floors_calibration_incomplete

    if floors_calibration_incomplete > 0:
        result.warning(f"{floors_calibration_incomplete} floors have insufficient calibration points (<2)")

    # Floor plan import status
    floors_imported = [f for f in floors if f.verification_status and f.verification_status.value == "IMPORTED"]
    floors_verified = [f for f in floors if f.verification_status and f.verification_status.value == "VERIFIED"]
    floors_draft = [f for f in floors if f.verification_status and f.verification_status.value == "DRAFT"]
    result.stats['floors_imported'] = len(floors_imported)
    result.stats['floors_verified'] = len(floors_verified)
    result.stats['floors_draft'] = len(floors_draft)

    # Rooms without building
    all_rooms = db.query(Room).all()
    rooms_no_building = [r for r in all_rooms if r.building_id is None]
    result.stats['rooms_no_building'] = len(rooms_no_building)
    if rooms_no_building:
        result.warning(f"{len(rooms_no_building)} rooms have no building_id")

    # Rooms without floor
    rooms_no_floor_all = [r for r in all_rooms if r.floor_id is None and r.building_id is not None]
    result.stats['rooms_without_floor'] = len(rooms_no_floor_all)

    # Indoor nodes without building
    indoor_nodes_no_building = [n for n in nodes if n.floor_id is not None and n.building_id is None]
    result.stats['indoor_nodes_no_building'] = len(indoor_nodes_no_building)
    if indoor_nodes_no_building:
        result.warning(f"{len(indoor_nodes_no_building)} indoor nodes have floor_id but no building_id")

    # Geometric edges with NULL distance
    geometric_edges_no_distance = [e for e in edges if e.distance is None and not e.floor_change]
    result.stats['geometric_edges_no_distance'] = len(geometric_edges_no_distance)

    # Edges crossing incompatible floors
    cross_floor_edges = []
    for e in edges:
        from_node = nodes_by_id.get(e.from_node_id)
        to_node = nodes_by_id.get(e.to_node_id)
        if from_node and to_node:
            if from_node.building_id != to_node.building_id and not e.floor_change:
                cross_floor_edges.append(e)
    result.stats['cross_building_edges'] = len(cross_floor_edges)
    if cross_floor_edges:
        result.warning(f"{len(cross_floor_edges)} edges cross buildings without floor_change flag")

    # Missing provenance on indoor objects
    # Nodes without provenance (indoor only)
    indoor_nodes_no_provenance = [n for n in indoor_nodes if not hasattr(n, 'provenance') or getattr(n, 'provenance', None) is None]
    result.stats['indoor_nodes_no_provenance'] = len(indoor_nodes_no_provenance)

    # Disconnected indoor graph per building
    building_indoor_nodes = {}
    for n in indoor_nodes:
        if n.building_id:
            if n.building_id not in building_indoor_nodes:
                building_indoor_nodes[n.building_id] = []
            building_indoor_nodes[n.building_id].append(n)

    for bid, bnodes in building_indoor_nodes.items():
        bnode_ids = {n.id for n in bnodes}
        bedges = [e for e in edges if e.from_node_id in bnode_ids and e.to_node_id in bnode_ids]
        if len(bedges) == 0 and len(bnodes) > 1:
            building = db.query(Building).filter(Building.id == bid).first()
            bname = building.name if building else str(bid)
            result.warning(f"Building '{bname}' (id={bid}) has {len(bnodes)} indoor nodes but no connecting edges")

    # Missing entrance GPS for buildings
    buildings_with_entrances = set()
    for n in nodes:
        if n.node_type and n.node_type.value == "ENTRANCE" and n.building_id:
            buildings_with_entrances.add(n.building_id)

    buildings_without_entrances = [b for b in buildings if b.id not in buildings_with_entrances]
    result.stats['buildings_without_entrance'] = len(buildings_without_entrances)
    if buildings_without_entrances:
        result.warning(f"{len(buildings_without_entrances)} buildings have no ENTRANCE node with GPS")

    # Vertical transition statistics
    stairs_edges = [e for e in edges if e.edge_type and e.edge_type.value == "STAIRS"]
    elevator_edges = [e for e in edges if e.edge_type and e.edge_type.value == "ELEVATOR"]
    ramp_edges = [e for e in edges if e.edge_type and e.edge_type.value == "RAMP"]
    result.stats['stairs_edges'] = len(stairs_edges)
    result.stats['elevator_edges'] = len(elevator_edges)
    result.stats['ramp_edges'] = len(ramp_edges)

    # Accessibility statistics
    inaccessible_nodes = [n for n in nodes if not n.is_accessible]
    inaccessible_edges = [e for e in edges if not e.accessible]
    result.stats['inaccessible_nodes'] = len(inaccessible_nodes)
    result.stats['inaccessible_edges'] = len(inaccessible_edges)

    return result


def deduplicate_edges(db: Session) -> int:
    """Remove duplicate edges, keeping the one with shorter distance.
    Returns number of edges removed."""
    edges = db.query(NavigationEdge).filter(NavigationEdge.is_active == True).all()
    edge_pairs = defaultdict(list)
    for e in edges:
        key = tuple(sorted([e.from_node_id, e.to_node_id]))
        edge_pairs[key].append(e)

    removed = 0
    for pair, elist in edge_pairs.items():
        if len(elist) <= 1:
            continue
        # Keep the one with shortest distance
        elist.sort(key=lambda e: e.distance if e.distance is not None else float('inf'))
        keep = elist[0]
        for e in elist[1:]:
            db.delete(e)
            removed += 1
    db.commit()
    return removed
