"""Data quality validation service for CampusNav locations."""
import math
from typing import List, Dict, Optional, Tuple
from collections import defaultdict
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.location import Location, VerificationStatus
from app.models.indoor import NavigationNode, NavigationEdge


DUPLICATE_THRESHOLD_METERS = 15.0


def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


class DataQualityReport:
    def __init__(self):
        self.errors: List[str] = []
        self.warnings: List[str] = []
        self.stats: Dict[str, int] = {}
        self.duplicate_pairs: List[Dict] = []

    def error(self, msg: str):
        self.errors.append(msg)

    def warning(self, msg: str):
        self.warnings.append(msg)

    @property
    def ok(self) -> bool:
        return len(self.errors) == 0


def validate_coordinates(loc: Location, report: DataQualityReport):
    """Check coordinate validity."""
    if loc.latitude is None or loc.longitude is None:
        report.warning(f"Location {loc.id} ({loc.name}): missing coordinates")
        return
    if not (-90 <= loc.latitude <= 90):
        report.error(f"Location {loc.id} ({loc.name}): invalid latitude {loc.latitude}")
    if not (-180 <= loc.longitude <= 180):
        report.error(f"Location {loc.id} ({loc.name}): invalid longitude {loc.longitude}")
    if loc.latitude == 0.0 and loc.longitude == 0.0:
        report.error(f"Location {loc.id} ({loc.name}): suspicious zero coordinates (0,0)")


def validate_accuracy(loc: Location, report: DataQualityReport):
    """Check GPS accuracy."""
    if loc.accuracy_meters is not None:
        if loc.accuracy_meters < 0:
            report.error(f"Location {loc.id} ({loc.name}): negative accuracy {loc.accuracy_meters}")
        elif loc.accuracy_meters > 100:
            report.warning(f"Location {loc.id} ({loc.name}): suspiciously poor accuracy {loc.accuracy_meters}m")


def validate_relationships(loc: Location, db: Session, report: DataQualityReport):
    """Check building/floor/room relationships."""
    if loc.building_id is not None:
        from app.models.building import Building
        if not db.query(Building).filter(Building.id == loc.building_id).first():
            report.error(f"Location {loc.id} ({loc.name}): building_id {loc.building_id} does not exist")
    if loc.floor_id is not None:
        from app.models.indoor import Floor
        if not db.query(Floor).filter(Floor.id == loc.floor_id).first():
            report.error(f"Location {loc.id} ({loc.name}): floor_id {loc.floor_id} does not exist")
    if loc.room_id is not None:
        from app.models.room import Room
        if not db.query(Room).filter(Room.id == loc.room_id).first():
            report.error(f"Location {loc.id} ({loc.name}): room_id {loc.room_id} does not exist")


def validate_node_mapping(loc: Location, node_coords: set, report: DataQualityReport):
    """Check if location has a matching navigation node."""
    if loc.latitude is not None and loc.longitude is not None:
        key = (round(loc.latitude, 6), round(loc.longitude, 6))
        if key not in node_coords:
            report.warning(f"Location {loc.id} ({loc.name}): no matching navigation node")


def find_duplicates(db: Session, threshold_meters: float = DUPLICATE_THRESHOLD_METERS) -> List[Dict]:
    """Find location pairs within threshold_meters of each other."""
    locations = db.query(Location).filter(
        Location.is_active == True,
        Location.latitude.isnot(None),
        Location.longitude.isnot(None),
    ).all()

    pairs = []
    for i, loc1 in enumerate(locations):
        for loc2 in locations[i + 1:]:
            dist = haversine(loc1.latitude, loc1.longitude, loc2.latitude, loc2.longitude)
            if dist <= threshold_meters:
                reason = []
                if loc1.name.lower() == loc2.name.lower():
                    reason.append("same_name")
                elif any(w in loc2.name.lower() for w in loc1.name.lower().split()):
                    reason.append("similar_name")
                if loc1.building_id and loc1.building_id == loc2.building_id:
                    reason.append("same_building")
                pairs.append({
                    "location_1": {"id": loc1.id, "name": loc1.name},
                    "location_2": {"id": loc2.id, "name": loc2.name},
                    "distance_meters": round(dist, 1),
                    "reasons": reason,
                })
    return pairs


def find_name_duplicates(db: Session) -> List[Dict]:
    """Find locations with identical names."""
    dupes = db.query(
        Location.name, func.count(Location.id)
    ).filter(
        Location.is_active == True
    ).group_by(Location.name).having(func.count(Location.id) > 1).all()

    results = []
    for name, count in dupes:
        locs = db.query(Location).filter(
            Location.name == name, Location.is_active == True
        ).all()
        results.append({
            "name": name,
            "count": count,
            "locations": [{"id": l.id, "source": l.source.value if l.source else None} for l in locs],
        })
    return results


def run_data_quality_audit(db: Session) -> DataQualityReport:
    """Run full data quality audit."""
    report = DataQualityReport()

    locations = db.query(Location).filter(Location.is_active == True).all()
    nodes = db.query(NavigationNode).filter(NavigationNode.is_active == True).all()

    node_coords = set()
    for n in nodes:
        if n.latitude and n.longitude:
            node_coords.add((round(n.latitude, 6), round(n.longitude, 6)))

    # Stats
    report.stats["total_locations"] = len(locations)
    report.stats["verified"] = sum(1 for l in locations if l.verification_status == VerificationStatus.VERIFIED)
    report.stats["unverified"] = sum(1 for l in locations if l.verification_status == VerificationStatus.UNVERIFIED)
    report.stats["field_captured"] = sum(1 for l in locations if l.verification_status == VerificationStatus.FIELD_CAPTURED)
    report.stats["reviewed"] = sum(1 for l in locations if l.verification_status == VerificationStatus.REVIEWED)
    report.stats["missing_coordinates"] = sum(1 for l in locations if l.latitude is None or l.longitude is None)
    report.stats["missing_accuracy"] = sum(1 for l in locations if l.accuracy_meters is None)
    report.stats["unmapped_to_node"] = sum(1 for l in locations if l.latitude and l.longitude and (round(l.latitude, 6), round(l.longitude, 6)) not in node_coords)

    # Per-location validation
    for loc in locations:
        validate_coordinates(loc, report)
        validate_accuracy(loc, report)
        validate_relationships(loc, db, report)
        validate_node_mapping(loc, node_coords, report)

    # Duplicates
    report.duplicate_pairs = find_duplicates(db)
    report.stats["duplicate_pairs"] = len(report.duplicate_pairs)

    name_dupes = find_name_duplicates(db)
    report.stats["name_duplicates"] = len(name_dupes)
    for nd in name_dupes:
        report.warning(f"Duplicate name '{nd['name']}' appears {nd['count']} times (IDs: {[l['id'] for l in nd['locations']]})")

    return report
