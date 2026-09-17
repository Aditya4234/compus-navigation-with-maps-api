from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.database import get_db
from app.schemas.navigation import NavigationRequest, NavigationResponse, NavigationHistoryResponse
from app.services.maps_service import get_route
from app.models.navigation import NavigationHistory
from app.core.deps import get_current_user, get_current_user_optional
from app.models.user import User

router = APIRouter(prefix="/navigation", tags=["Navigation"])

@router.post("/route", response_model=NavigationResponse)
async def compute_route(payload: NavigationRequest, db: Session = Depends(get_db), current_user: Optional[User] = Depends(get_current_user_optional)):
    # validate coordinates
    if not (-90 <= payload.origin.latitude <= 90) or not (-180 <= payload.origin.longitude <= 180):
        raise HTTPException(status_code=400, detail="Invalid origin coordinates")
    if not (-90 <= payload.destination.latitude <= 90) or not (-180 <= payload.destination.longitude <= 180):
        raise HTTPException(status_code=400, detail="Invalid destination coordinates")
    if payload.origin.latitude == payload.destination.latitude and payload.origin.longitude == payload.destination.longitude:
        raise HTTPException(status_code=400, detail="Origin and destination cannot be same")

    result = await get_route(
        payload.origin.latitude, payload.origin.longitude,
        payload.destination.latitude, payload.destination.longitude,
        payload.travel_mode
    )
    # Save history if user authenticated
    user_id = current_user.id if current_user else None
    history = NavigationHistory(
        user_id=user_id,
        origin_name=payload.origin_name,
        origin_latitude=payload.origin.latitude,
        origin_longitude=payload.origin.longitude,
        destination_name=payload.destination_name,
        destination_latitude=payload.destination.latitude,
        destination_longitude=payload.destination.longitude,
        travel_mode=payload.travel_mode.value,
        distance=result["distance_meters"],
        duration=result["duration_seconds"]
    )
    db.add(history)
    db.commit()

    return NavigationResponse(
        success=True,
        origin=payload.origin_name,
        destination=payload.destination_name,
        distance_meters=result["distance_meters"],
        duration_seconds=result["duration_seconds"],
        distance_text=result["distance_text"],
        duration_text=result["duration_text"],
        travel_mode=payload.travel_mode,
        steps=result["steps"],
        polyline=result["polyline"]
    )

@router.post("/matrix")
async def compute_matrix(payload: dict, db: Session = Depends(get_db)):
    from app.services.maps_service import haversine, format_distance, format_duration, SPEEDS
    from app.schemas.navigation import TravelMode
    origins = payload.get("origins") or []
    destinations = payload.get("destinations") or []
    try:
        travel_mode = TravelMode(payload.get("travel_mode", "WALK"))
    except ValueError:
        travel_mode = TravelMode.WALK
    speed = SPEEDS.get(travel_mode, 1.4)
    rows = []
    for o in origins:
        row = []
        olat, olng = float(o.get("latitude", o.get("lat", 0))), float(o.get("longitude", o.get("lng", 0)))
        for d in destinations:
            dlat, dlng = float(d.get("latitude", d.get("lat", 0))), float(d.get("longitude", d.get("lng", 0)))
            dist = haversine(olat, olng, dlat, dlng)
            dur = dist / speed if speed else dist
            row.append({
                "distance_meters": dist,
                "duration_seconds": dur,
                "distance_text": format_distance(dist),
                "duration_text": format_duration(dur),
            })
        rows.append(row)
    return {"success": True, "travel_mode": travel_mode.value, "matrix": rows}

@router.get("/history", response_model=List[NavigationHistoryResponse])
def get_history(skip: int = 0, limit: int = 50, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(NavigationHistory).filter(NavigationHistory.user_id == current_user.id).order_by(NavigationHistory.created_at.desc())
    return q.offset(skip).limit(limit).all()

@router.delete("/history/{history_id}")
def delete_history(history_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    h = db.query(NavigationHistory).filter(NavigationHistory.id == history_id, NavigationHistory.user_id == current_user.id).first()
    if not h:
        raise HTTPException(status_code=404, detail="History not found")
    db.delete(h)
    db.commit()
    return {"success": True}

# Spec Task 25 aliases: outdoor / indoor / combined
@router.post("/outdoor", response_model=NavigationResponse)
async def outdoor_route(payload: NavigationRequest, db: Session = Depends(get_db), current_user: Optional[User] = Depends(get_current_user_optional)):
    return await compute_route(payload, db, current_user)

@router.post("/indoor")
def indoor_alias(payload: dict, db: Session = Depends(get_db)):
    # delegate to indoor service: expects {from_node_id, to_node_id, accessible}
    from app.services.indoor_service import a_star, dijkstra, format_distance, format_duration
    from app.schemas.indoor import IndoorRouteRequest
    req = IndoorRouteRequest(**payload)
    func = a_star if req.algorithm=="astar" else dijkstra
    result, err = func(db, req.from_node_id, req.to_node_id, accessible_only=req.accessible)
    if err or not result:
        raise HTTPException(404, detail=err or "No indoor route")
    return {"success": True, "distance_meters": result["distance_meters"], "duration_seconds": result["duration_seconds"], "distance_text": format_distance(result["distance_meters"]), "duration_text": format_duration(result["duration_seconds"]), "steps": result["steps"], "path_node_ids": result["path_node_ids"], "floor_changes": result["floor_changes"]}

@router.post("/combined")
def combined_route(payload: dict, db: Session = Depends(get_db)):
    from app.services.indoor_service import get_combined_route, format_distance, format_duration
    origin = payload.get("origin_node_id")
    dest = payload.get("destination_node_id")
    origin_text = payload.get("origin_text")
    dest_text = payload.get("destination_text")
    accessible = payload.get("accessible", False)
    # resolve via text if needed
    if not origin and origin_text:
        from app.models.room import Room
        from sqlalchemy import or_
        from app.models.indoor import NavigationNode
        room=db.query(Room).filter(or_(Room.room_number.ilike(f"%{origin_text}%"), Room.name.ilike(f"%{origin_text}%"))).first()
        if room:
            n=db.query(NavigationNode).filter(NavigationNode.room_id==room.id).first()
            if n: origin=n.id
    if not dest and dest_text:
        from app.models.room import Room
        from sqlalchemy import or_
        from app.models.indoor import NavigationNode
        room=db.query(Room).filter(or_(Room.room_number.ilike(f"%{dest_text}%"), Room.name.ilike(f"%{dest_text}%"))).first()
        if room:
            n=db.query(NavigationNode).filter(NavigationNode.room_id==room.id).first()
            if n: dest=n.id
    if not origin or not dest:
        raise HTTPException(400, detail="Provide origin_node_id/destination_node_id or origin_text/destination_text")
    result, err = get_combined_route(db, origin, dest, accessible_only=accessible)
    if not result:
        raise HTTPException(404, detail=err or "No combined route")
    return {"success": True, "distance_meters": result["distance_meters"], "duration_seconds": result["duration_seconds"], "distance_text": format_distance(result["distance_meters"]), "duration_text": format_duration(result["duration_seconds"]), "steps": result["steps"], "path_node_ids": result["path_node_ids"]}


@router.post("/graph-route")
def graph_route(payload: dict, db: Session = Depends(get_db)):
    """Phase 6: Route between two locations by location IDs using navigation graph."""
    from app.models.location import Location
    from app.models.indoor import NavigationNode
    from app.services.indoor_service import a_star, dijkstra, format_distance, format_duration
    from app.schemas.navigation import (
        GraphRouteRequest, GraphRouteResponse, PathCoordinate, PathLocation, GraphRouteStep
    )

    req = GraphRouteRequest(**payload)

    # Validate origin and destination are not the same
    if req.origin_location_id == req.destination_location_id:
        raise HTTPException(status_code=400, detail="Origin and destination cannot be the same")

    # Look up locations
    origin_loc = db.query(Location).filter(Location.id == req.origin_location_id).first()
    if not origin_loc:
        raise HTTPException(status_code=404, detail=f"Origin location ID {req.origin_location_id} not found")
    dest_loc = db.query(Location).filter(Location.id == req.destination_location_id).first()
    if not dest_loc:
        raise HTTPException(status_code=404, detail=f"Destination location ID {req.destination_location_id} not found")

    # Resolve location to navigation node via proximity matching
    import math
    def _haversine(lat1, lon1, lat2, lon2):
        R = 6371000
        phi1, phi2 = math.radians(lat1), math.radians(lat2)
        dphi = math.radians(lat2 - lat1)
        dlambda = math.radians(lon2 - lon1)
        a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
        return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    NEAREST_NODE_THRESHOLD_M = 100

    def find_node_for_location(loc: Location) -> NavigationNode:
        if loc.latitude is None or loc.longitude is None:
            return None
        nodes = db.query(NavigationNode).filter(NavigationNode.is_active == True).all()
        best_node, best_dist = None, float("inf")
        for n in nodes:
            if n.latitude is None or n.longitude is None:
                continue
            dist = _haversine(loc.latitude, loc.longitude, n.latitude, n.longitude)
            if dist < best_dist:
                best_dist = dist
                best_node = n
        if best_node and best_dist <= NEAREST_NODE_THRESHOLD_M:
            return best_node
        return None

    origin_node = find_node_for_location(origin_loc)
    dest_node = find_node_for_location(dest_loc)

    if not origin_node:
        raise HTTPException(status_code=404, detail=f"Origin location '{origin_loc.name}' has no navigation node")
    if not dest_node:
        raise HTTPException(status_code=404, detail=f"Destination location '{dest_loc.name}' has no navigation node")

    # Run pathfinding
    func = a_star if req.algorithm == "astar" else dijkstra
    result, err = func(db, origin_node.id, dest_node.id, accessible_only=req.accessible)

    if not result or err:
        raise HTTPException(status_code=404, detail=err or "No route found between the specified locations")

    # Build ordered coordinates
    path_coords = []
    path_locations = []
    node_id_to_location = {}
    for node_id in result["path_node_ids"]:
        node = db.query(NavigationNode).filter(NavigationNode.id == node_id).first()
        if node:
            path_coords.append(PathCoordinate(latitude=node.latitude, longitude=node.longitude))
            # Find location for this node
            for loc in [origin_loc, dest_loc]:
                if (loc.latitude is not None and loc.longitude is not None and
                    round(node.latitude, 6) == round(loc.latitude, 6) and
                    round(node.longitude, 6) == round(loc.longitude, 6)):
                    node_id_to_location[node_id] = loc
                    break
            if node_id in node_id_to_location:
                loc = node_id_to_location[node_id]
                path_locations.append(PathLocation(location_id=loc.id, location_name=loc.name, node_id=node_id))
            else:
                path_locations.append(PathLocation(node_id=node_id))

    # Build steps with edge info
    steps = []
    path_ids = result["path_node_ids"]
    from app.models.indoor import NavigationEdge
    for i in range(len(path_ids) - 1):
        edge = db.query(NavigationEdge).filter(
            ((NavigationEdge.from_node_id == path_ids[i]) & (NavigationEdge.to_node_id == path_ids[i+1])) |
            ((NavigationEdge.from_node_id == path_ids[i+1]) & (NavigationEdge.to_node_id == path_ids[i])),
            NavigationEdge.is_active == True
        ).first()
        if edge:
            from_node = db.query(NavigationNode).filter(NavigationNode.id == path_ids[i]).first()
            to_node = db.query(NavigationNode).filter(NavigationNode.id == path_ids[i+1]).first()
            from_name = from_node.name if from_node else f"Node {path_ids[i]}"
            to_name = to_node.name if to_node else f"Node {path_ids[i+1]}"
            steps.append(GraphRouteStep(
                from_node_id=path_ids[i],
                to_node_id=path_ids[i+1],
                instruction=f"Go from {from_name} to {to_name}",
                distance_meters=edge.distance,
                duration_seconds=edge.estimated_time or edge.distance / 1.4,
                distance_text=format_distance(edge.distance),
                duration_text=format_duration(edge.estimated_time or edge.distance / 1.4),
                edge_type=edge.edge_type.value if edge.edge_type else "OUTDOOR",
                floor_change=edge.floor_change,
                accessible=edge.accessible,
            ))

    return GraphRouteResponse(
        success=True,
        origin_location_id=req.origin_location_id,
        destination_location_id=req.destination_location_id,
        origin_location_name=origin_loc.name,
        destination_location_name=dest_loc.name,
        distance_meters=result["distance_meters"],
        duration_seconds=result["duration_seconds"],
        distance_text=format_distance(result["distance_meters"]),
        duration_text=format_duration(result["duration_seconds"]),
        algorithm=req.algorithm,
        path_node_ids=result["path_node_ids"],
        path_coordinates=path_coords,
        path_locations=path_locations,
        steps=steps,
        floor_changes=result["floor_changes"],
        stairs_used=result.get("stairs_used", False),
        elevator_used=result.get("elevator_used", False),
        is_multibuilding=result.get("is_multibuilding", False),
        indoor_outdoor="outdoor",
    )
