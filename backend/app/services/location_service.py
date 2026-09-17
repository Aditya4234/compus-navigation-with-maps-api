"""Location geospatial helpers.

Haversine-based nearest-location search over the relational ``locations``
table. No PostGIS is used in this phase: at campus scale (hundreds of rows)
a Python-side scan is correct, simple, and portable across SQLite and
PostgreSQL. If location volume or query latency ever demands database-side
spatial indexing, the documented upgrade path is PostGIS
(``ST_DWithin`` / ``ST_Distance``); the service interface below would stay
the same.
"""
from typing import List, Optional, Tuple

from sqlalchemy.orm import Session

from app.models.location import Location
from app.services.maps_service import haversine


def validate_coordinates(latitude: float, longitude: float) -> None:
    """Raise ValueError when coordinates are out of WGS84 range."""
    if latitude is None or longitude is None:
        raise ValueError("latitude and longitude are required")
    if not (-90 <= latitude <= 90):
        raise ValueError("latitude must be between -90 and 90")
    if not (-180 <= longitude <= 180):
        raise ValueError("longitude must be between -180 and 180")


def find_nearest_locations(
    db: Session,
    latitude: float,
    longitude: float,
    radius_meters: float = 1000,
    limit: int = 20,
    category: Optional[str] = None,
    verification_status: Optional[str] = None,
    active_only: bool = True,
) -> List[Tuple[Location, float]]:
    """Return ``(location, distance_meters)`` pairs sorted by distance.

    - Validates the query point; raises ValueError on bad input.
    - Skips rows with missing/invalid stored coordinates defensively.
    - ``radius_meters`` must be positive; ``limit`` is clamped to 1..100.
    """
    validate_coordinates(latitude, longitude)
    if radius_meters is None or radius_meters <= 0:
        raise ValueError("radius_meters must be positive")
    limit = max(1, min(int(limit or 20), 100))

    query = db.query(Location)
    if active_only:
        query = query.filter(Location.is_active == True)  # noqa: E712
    if category:
        query = query.filter(Location.category == category)
    if verification_status:
        query = query.filter(Location.verification_status == verification_status)

    ranked: List[Tuple[Location, float]] = []
    for loc in query.all():
        if loc.latitude is None or loc.longitude is None:
            continue
        try:
            dist = haversine(latitude, longitude, loc.latitude, loc.longitude)
        except (TypeError, ValueError):
            continue
        if dist <= radius_meters:
            ranked.append((loc, dist))
    ranked.sort(key=lambda pair: pair[1])
    return ranked[:limit]
