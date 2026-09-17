"""Fix navigation graph: deduplicate edges, connect components, add missing location nodes."""
import math
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from app.db.database import SessionLocal, Base, engine
from app.models.indoor import NavigationNode, NavigationEdge, NodeType, EdgeType
from app.models.location import Location
from collections import defaultdict


def haversine(lat1, lon1, lat2, lon2):
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi/2)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(dlam/2)**2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))


def fix_graph():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        nodes = db.query(NavigationNode).filter(NavigationNode.is_active == True).all()
        edges = db.query(NavigationEdge).filter(NavigationEdge.is_active == True).all()
        locations = db.query(Location).filter(Location.is_active == True).all()

        print(f"Before fix: {len(nodes)} nodes, {len(edges)} edges, {len(locations)} locations")

        # 1. Deduplicate edges
        edge_pairs = defaultdict(list)
        for e in edges:
            key = tuple(sorted([e.from_node_id, e.to_node_id]))
            edge_pairs[key].append(e)

        removed = 0
        for pair, elist in edge_pairs.items():
            if len(elist) <= 1:
                continue
            elist.sort(key=lambda e: e.distance)
            keep = elist[0]
            for e in elist[1:]:
                db.delete(e)
                removed += 1
        db.commit()
        print(f"Removed {removed} duplicate edges")

        # 2. Find unmapped locations and add nodes
        nodes_all = db.query(NavigationNode).filter(NavigationNode.is_active == True).all()
        node_coords = {}
        for n in nodes_all:
            if n.latitude is not None and n.longitude is not None:
                node_coords[(round(n.latitude, 6), round(n.longitude, 6))] = n

        added_nodes = 0
        for loc in locations:
            if loc.latitude is None or loc.longitude is None:
                continue
            key = (round(loc.latitude, 6), round(loc.longitude, 6))
            if key not in node_coords:
                node = NavigationNode(
                    latitude=loc.latitude,
                    longitude=loc.longitude,
                    x=0, y=0,
                    node_type=NodeType.OTHER,
                    name=loc.name,
                    building_id=loc.building_id,
                    is_accessible=True,
                )
                db.add(node)
                db.flush()
                node_coords[key] = node
                added_nodes += 1
                print(f"  + Node for unmapped location: {loc.name} (ID {node.id})")

        db.commit()
        print(f"Added {added_nodes} nodes for unmapped locations")

        # 3. Connect components: find nearest neighbor for each disconnected node
        nodes_all = db.query(NavigationNode).filter(NavigationNode.is_active == True).all()
        edges_all = db.query(NavigationEdge).filter(NavigationEdge.is_active == True).all()

        # Build adjacency
        adj = defaultdict(set)
        for e in edges_all:
            adj[e.from_node_id].add(e.to_node_id)
            adj[e.to_node_id].add(e.from_node_id)

        # Find components
        visited = set()
        components = []
        for n in nodes_all:
            if n.id not in visited:
                comp = []
                stack = [n.id]
                while stack:
                    cur = stack.pop()
                    if cur in visited:
                        continue
                    visited.add(cur)
                    comp.append(cur)
                    for nb in adj[cur]:
                        if nb not in visited:
                            stack.append(nb)
                components.append(comp)

        print(f"Found {len(components)} components before bridging")

        if len(components) > 1:
            # For each smaller component, connect to nearest node in largest component
            components.sort(key=len, reverse=True)
            main_comp = set(components[0])
            node_map = {n.id: n for n in nodes_all}

            bridge_count = 0
            for comp in components[1:]:
                for nid in comp:
                    node = node_map[nid]
                    if node.latitude is None or node.longitude is None:
                        continue
                    # Find nearest node in main component
                    best_dist = float('inf')
                    best_id = None
                    for main_nid in main_comp:
                        main_node = node_map[main_nid]
                        if main_node.latitude is None or main_node.longitude is None:
                            continue
                        d = haversine(node.latitude, node.longitude, main_node.latitude, main_node.longitude)
                        if d < best_dist:
                            best_dist = d
                            best_id = main_nid

                    if best_id and best_dist < 500:  # Only bridge if < 500m
                        # Check if edge already exists
                        existing = db.query(NavigationEdge).filter(
                            ((NavigationEdge.from_node_id == nid) & (NavigationEdge.to_node_id == best_id)) |
                            ((NavigationEdge.from_node_id == best_id) & (NavigationEdge.to_node_id == nid))
                        ).first()
                        if not existing:
                            edge = NavigationEdge(
                                from_node_id=nid,
                                to_node_id=best_id,
                                distance=round(best_dist, 1),
                                estimated_time=round(best_dist / 1.4, 1),
                                edge_type=EdgeType.OUTDOOR,
                                accessible=True,
                                floor_change=False,
                            )
                            db.add(edge)
                            bridge_count += 1
                            main_comp.add(nid)
                            print(f"  Bridge: node {nid} ({node.name}) -> node {best_id} ({node_map[best_id].name}) [{best_dist:.0f}m]")

            db.commit()
            print(f"Added {bridge_count} bridge edges")

        # 4. Final validation
        nodes_final = db.query(NavigationNode).filter(NavigationNode.is_active == True).all()
        edges_final = db.query(NavigationEdge).filter(NavigationEdge.is_active == True).all()

        # Check components again
        adj2 = defaultdict(set)
        for e in edges_final:
            adj2[e.from_node_id].add(e.to_node_id)
            adj2[e.to_node_id].add(e.from_node_id)
        visited2 = set()
        comps2 = []
        for n in nodes_final:
            if n.id not in visited2:
                comp = []
                stack = [n.id]
                while stack:
                    cur = stack.pop()
                    if cur in visited2:
                        continue
                    visited2.add(cur)
                    comp.append(cur)
                    for nb in adj2[cur]:
                        if nb not in visited2:
                            stack.append(nb)
                comps2.append(comp)

        print(f"\nAfter fix: {len(nodes_final)} nodes, {len(edges_final)} edges, {len(comps2)} components")
        for i, c in enumerate(comps2):
            print(f"  Component {i+1}: {len(c)} nodes")

    except Exception as e:
        db.rollback()
        print(f"Error: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    fix_graph()
