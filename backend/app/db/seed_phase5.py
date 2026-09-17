"""Seed script for phase5_campus_metadata.json — 32 real MUIT campus locations with navigation nodes and edges."""
import json
import re
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from app.db.database import SessionLocal, Base, engine
from app.models.location import Location, LocationCategory
from app.models.indoor import NavigationNode, NavigationEdge, NodeType, EdgeType

IMPORTANT_NAMES = {"main gate", "central library", "fee portal", "admission cell", "university campus entrance"}
IMPORTANT_CATEGORIES = {"ADMINISTRATION", "LIBRARY"}

def slugify(name: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')

def classify(name: str, block: str) -> LocationCategory:
    n = name.lower()
    b = block.lower()
    if any(k in n for k in ["gate", "entrance", "admission", "visitor"]):
        return LocationCategory.ADMINISTRATION
    if any(k in n for k in ["library", "computer lab"]):
        return LocationCategory.LIBRARY
    if any(k in n for k in ["canteen", "cafe", "coffee"]):
        return LocationCategory.FOOD
    if any(k in n for k in ["parking"]):
        return LocationCategory.PARKING
    if any(k in n for k in ["sports", "ground"]):
        return LocationCategory.SPORTS
    if any(k in n for k in ["hostel"]):
        return LocationCategory.HOSTEL
    if any(k in n for k in ["lab", "workshop"]):
        return LocationCategory.LABORATORY
    if any(k in n for k in ["department", "school", "humanities", "engineering school", "pharmaceutical"]):
        return LocationCategory.DEPARTMENT
    if any(k in n for k in ["auditorium", "miif", "incubation"]):
        return LocationCategory.ADMINISTRATION
    if any(k in n for k in ["plant", "energy", "solar"]):
        return LocationCategory.OTHER
    if "block" in b or "block" in n:
        return LocationCategory.BUILDING
    return LocationCategory.OTHER

def marker_color(name: str, cat: LocationCategory) -> str:
    n = name.lower()
    if cat in IMPORTANT_CATEGORIES:
        return "red"
    if any(k in n for k in IMPORTANT_NAMES):
        return "red"
    if "engineering" in n and ("school" in n or "technology" in n):
        return "red"
    return "yellow"

def seed_phase5():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        with open("/home/aditya/Downloads/phase5_campus_metadata.json") as f:
            data = json.load(f)

        # Check if already seeded
        existing = db.query(Location).count()
        if existing >= 30:
            print(f"Already {existing} locations — skipping phase5 seed.")
            return

        print(f"Seeding {len(data)} locations from phase5_campus_metadata.json ...")

        loc_map = {}  # name -> Location
        for item in data:
            cat = classify(item["name"], item.get("block", ""))
            color = marker_color(item["name"], cat)
            slug = slugify(item["name"])
            # ensure unique slug
            base_slug = slug
            counter = 1
            while db.query(Location).filter(Location.slug == slug).first():
                slug = f"{base_slug}-{counter}"
                counter += 1

            loc = Location(
                name=item["name"],
                slug=slug,
                category=cat,
                description=f"{item.get('block', '')} — {item.get('floor', 'Ground')}",
                latitude=item["latitude"],
                longitude=item["longitude"],
                marker_color=color,
                is_active=True,
            )
            db.add(loc)
            db.flush()
            loc_map[item["name"]] = loc
            print(f"  + Location #{item['id']}: {item['name']} ({cat.value}, {color})")

        db.commit()
        print(f"Created {len(loc_map)} locations.")

        # Create navigation nodes for each location
        node_map = {}  # name -> NavigationNode
        for item in data:
            loc = loc_map[item["name"]]
            node = NavigationNode(
                latitude=loc.latitude,
                longitude=loc.longitude,
                x=0, y=0,
                node_type=NodeType.OTHER,
                name=loc.name,
                building_id=None,
                is_accessible=True,
            )
            db.add(node)
            db.flush()
            node_map[item["name"]] = node
            print(f"  + Node for: {item['name']}")

        db.commit()
        print(f"Created {len(node_map)} navigation nodes.")

        # Create edges from connections
        edge_set = set()
        edge_count = 0
        for item in data:
            from_name = item["name"]
            from_node = node_map.get(from_name)
            if not from_node:
                continue
            for conn_name in item.get("connected_to", []):
                to_node = node_map.get(conn_name)
                if not to_node:
                    continue
                # avoid duplicate edges (A->B and B->A)
                key = tuple(sorted([from_node.id, to_node.id]))
                if key in edge_set:
                    continue
                edge_set.add(key)

                # haversine distance
                import math
                R = 6371000
                lat1, lon1 = math.radians(from_node.latitude), math.radians(from_node.longitude)
                lat2, lon2 = math.radians(to_node.latitude), math.radians(to_node.longitude)
                dlat = lat2 - lat1
                dlon = lon2 - lon1
                a = math.sin(dlat/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin(dlon/2)**2
                dist = R * 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))

                edge = NavigationEdge(
                    from_node_id=from_node.id,
                    to_node_id=to_node.id,
                    distance=round(dist, 1),
                    estimated_time=round(dist / 1.4, 1),  # walking speed
                    edge_type=EdgeType.OUTDOOR,
                    accessible=True,
                    floor_change=False,
                )
                db.add(edge)
                edge_count += 1

        db.commit()
        print(f"Created {edge_count} navigation edges.")
        print("Phase5 seed complete!")

    except Exception as e:
        db.rollback()
        print(f"Error: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    seed_phase5()
