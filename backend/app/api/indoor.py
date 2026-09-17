from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional
from app.db.database import get_db
from app.models.indoor import Campus, Floor, Zone, NavigationNode, NavigationEdge, Person, Seat, Timetable, ExamSchedule
from app.models.building import Building
from app.models.room import Room
from app.schemas.room import RoomResponse
from app.schemas.indoor import (
    CampusCreate, CampusUpdate, CampusResponse,
    FloorCreate, FloorUpdate, FloorResponse,
    ZoneCreate, ZoneUpdate, ZoneResponse,
    NodeCreate, NodeUpdate, NodeResponse,
    EdgeCreate, EdgeUpdate, EdgeResponse,
    PersonCreate, PersonUpdate, PersonResponse,
    IndoorRouteRequest, IndoorRouteResponse, MultifloorRequest,
    TimetableCreate, TimetableResponse, ExamCreate, ExamResponse
)
from app.core.deps import require_admin, get_current_user_optional
from app.models.user import User
from app.services.indoor_service import a_star, dijkstra, get_combined_route, format_distance, format_duration

campus_router = APIRouter(prefix="/campuses", tags=["Campus"])
floor_router = APIRouter(prefix="/floors", tags=["Floors"])
zone_router = APIRouter(prefix="/zones", tags=["Zones"])
node_router = APIRouter(prefix="/navigation-nodes", tags=["NavigationNodes"])
edge_router = APIRouter(prefix="/navigation-edges", tags=["NavigationEdges"])
person_router = APIRouter(prefix="/people", tags=["People"])
faculty_router = APIRouter(prefix="/faculty", tags=["Faculty"])
school_router = APIRouter(prefix="/schools", tags=["Schools"])
timetable_router = APIRouter(prefix="/timetable", tags=["Timetable"])
indoor_router = APIRouter(prefix="/indoor", tags=["IndoorNavigation"])

# Campus CRUD
@campus_router.get("", response_model=List[CampusResponse])
def list_campuses(db: Session=Depends(get_db)):
    return db.query(Campus).all()
@campus_router.get("/{campus_id}", response_model=CampusResponse)
def get_campus(campus_id:int, db:Session=Depends(get_db)):
    c=db.query(Campus).filter(Campus.id==campus_id).first()
    if not c: raise HTTPException(404, "Campus not found")
    return c
@campus_router.post("", response_model=CampusResponse)
def create_campus(payload:CampusCreate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    if db.query(Campus).filter(Campus.code==payload.code).first():
        raise HTTPException(400, "Campus code exists")
    c=Campus(**payload.model_dump())
    db.add(c); db.commit(); db.refresh(c); return c
@campus_router.put("/{campus_id}", response_model=CampusResponse)
def update_campus(campus_id:int, payload:CampusUpdate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    c=db.query(Campus).filter(Campus.id==campus_id).first()
    if not c: raise HTTPException(404, "Campus not found")
    for k,v in payload.model_dump(exclude_unset=True).items(): setattr(c,k,v)
    db.commit(); db.refresh(c); return c
@campus_router.delete("/{campus_id}")
def delete_campus(campus_id:int, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    c=db.query(Campus).filter(Campus.id==campus_id).first()
    if not c: raise HTTPException(404, "Campus not found")
    db.delete(c); db.commit(); return {"success":True}

# Floors
@floor_router.get("", response_model=List[FloorResponse])
def list_floors(building_id:Optional[int]=None, db:Session=Depends(get_db)):
    q=db.query(Floor)
    if building_id: q=q.filter(Floor.building_id==building_id)
    return q.order_by(Floor.floor_number).all()
@floor_router.get("/{floor_id}", response_model=FloorResponse)
def get_floor(floor_id:int, db:Session=Depends(get_db)):
    f=db.query(Floor).filter(Floor.id==floor_id).first()
    if not f: raise HTTPException(404, "Floor not found")
    return f
@floor_router.post("", response_model=FloorResponse)
def create_floor(payload:FloorCreate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    b=db.query(Building).filter(Building.id==payload.building_id).first()
    if not b: raise HTTPException(404, "Building not found")
    f=Floor(**payload.model_dump())
    db.add(f); db.commit(); db.refresh(f); return f
@floor_router.put("/{floor_id}", response_model=FloorResponse)
def update_floor(floor_id:int, payload:FloorUpdate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    f=db.query(Floor).filter(Floor.id==floor_id).first()
    if not f: raise HTTPException(404, "Floor not found")
    for k,v in payload.model_dump(exclude_unset=True).items(): setattr(f,k,v)
    db.commit(); db.refresh(f); return f
@floor_router.delete("/{floor_id}")
def delete_floor(floor_id:int, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    f=db.query(Floor).filter(Floor.id==floor_id).first()
    if not f: raise HTTPException(404, "Floor not found")
    db.delete(f); db.commit(); return {"success":True}

# Phase 10: Floor plan import and calibration
@floor_router.post("/{floor_id}/import-floor-plan")
def import_floor_plan(floor_id:int, file:bytes=..., content_type:str=..., db:Session=Depends(get_db), user:User=Depends(require_admin)):
    """Import a floor plan file (SVG/PNG). Admin only. Does not fabricate data."""
    from app.services.floor_plan_service import import_floor_plan as do_import
    try:
        floor = do_import(db, floor_id, file, content_type, user.id)
        return {"success": True, "floor_id": floor.id, "version": floor.version, "storage_key": floor.floor_plan_storage_key}
    except ValueError as e:
        raise HTTPException(400, str(e))

@floor_router.post("/{floor_id}/calibration")
def update_calibration(floor_id:int, payload:dict, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    """Update GPS↔canvas calibration data for a floor. Admin only."""
    from app.services.floor_plan_service import update_calibration as do_calibrate
    try:
        floor = do_calibrate(db, floor_id, payload)
        return {"success": True, "floor_id": floor.id, "calibration_data": floor.calibration_data}
    except ValueError as e:
        raise HTTPException(400, str(e))

@floor_router.post("/{floor_id}/verify")
def verify_floor_plan(floor_id:int, payload:dict, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    """Verify or review a floor plan. Admin only."""
    from app.models.indoor import FloorPlanStatus
    f=db.query(Floor).filter(Floor.id==floor_id).first()
    if not f: raise HTTPException(404, "Floor not found")
    status = payload.get("verification_status")
    if status not in [s.value for s in FloorPlanStatus]:
        raise HTTPException(400, f"Invalid status. Must be one of: {[s.value for s in FloorPlanStatus]}")
    f.verification_status = FloorPlanStatus(status)
    if status == "VERIFIED":
        from sqlalchemy.sql import func
        f.verified_at = func.now()
        f.verified_by = user.id
    db.commit(); db.refresh(f)
    return {"success": True, "floor_id": f.id, "verification_status": f.verification_status}

@floor_router.get("/{floor_id}/rooms", response_model=List[RoomResponse])
def get_floor_rooms(floor_id:int, db:Session=Depends(get_db)):
    f=db.query(Floor).filter(Floor.id==floor_id).first()
    if not f: raise HTTPException(404, "Floor not found")
    from app.models.room import Room
    return db.query(Room).filter(Room.floor_id==floor_id).all()

# Zones
@zone_router.get("", response_model=List[ZoneResponse])
def list_zones(floor_id:Optional[int]=None, db:Session=Depends(get_db)):
    q=db.query(Zone)
    if floor_id: q=q.filter(Zone.floor_id==floor_id)
    return q.all()
@zone_router.get("/{zone_id}", response_model=ZoneResponse)
def get_zone(zone_id:int, db:Session=Depends(get_db)):
    z=db.query(Zone).filter(Zone.id==zone_id).first()
    if not z: raise HTTPException(404, "Zone not found")
    return z
@zone_router.post("", response_model=ZoneResponse)
def create_zone(payload:ZoneCreate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    z=Zone(**payload.model_dump())
    db.add(z); db.commit(); db.refresh(z); return z
@zone_router.put("/{zone_id}", response_model=ZoneResponse)
def update_zone(zone_id:int, payload:ZoneUpdate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    z=db.query(Zone).filter(Zone.id==zone_id).first()
    if not z: raise HTTPException(404, "Zone not found")
    for k,v in payload.model_dump(exclude_unset=True).items(): setattr(z,k,v)
    db.commit(); db.refresh(z); return z
@zone_router.delete("/{zone_id}")
def delete_zone(zone_id:int, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    z=db.query(Zone).filter(Zone.id==zone_id).first()
    if not z: raise HTTPException(404, "Zone not found")
    db.delete(z); db.commit(); return {"success":True}

# Nodes
@node_router.get("", response_model=List[NodeResponse])
def list_nodes(building_id:Optional[int]=None, floor_id:Optional[int]=None, node_type:Optional[str]=None, db:Session=Depends(get_db)):
    q=db.query(NavigationNode)
    if building_id: q=q.filter(NavigationNode.building_id==building_id)
    if floor_id: q=q.filter(NavigationNode.floor_id==floor_id)
    if node_type: q=q.filter(NavigationNode.node_type==node_type)
    return q.all()
@node_router.get("/{node_id}", response_model=NodeResponse)
def get_node(node_id:int, db:Session=Depends(get_db)):
    n=db.query(NavigationNode).filter(NavigationNode.id==node_id).first()
    if not n: raise HTTPException(404, "Node not found")
    return n
@node_router.post("", response_model=NodeResponse)
def create_node(payload:NodeCreate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    n=NavigationNode(**payload.model_dump())
    db.add(n); db.commit(); db.refresh(n); return n
@node_router.post("/bulk", response_model=List[NodeResponse])
def bulk_nodes(payload: List[NodeCreate], db:Session=Depends(get_db), user:User=Depends(require_admin)):
    nodes=[NavigationNode(**p.model_dump()) for p in payload]
    db.add_all(nodes); db.commit()
    for n in nodes: db.refresh(n)
    return nodes
@node_router.put("/{node_id}", response_model=NodeResponse)
def update_node(node_id:int, payload:NodeUpdate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    n=db.query(NavigationNode).filter(NavigationNode.id==node_id).first()
    if not n: raise HTTPException(404, "Node not found")
    for k,v in payload.model_dump(exclude_unset=True).items(): setattr(n,k,v)
    db.commit(); db.refresh(n); return n
@node_router.delete("/{node_id}")
def delete_node(node_id:int, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    n=db.query(NavigationNode).filter(NavigationNode.id==node_id).first()
    if not n: raise HTTPException(404, "Node not found")
    # delete related edges
    db.query(NavigationEdge).filter(or_(NavigationEdge.from_node_id==node_id, NavigationEdge.to_node_id==node_id)).delete()
    db.delete(n); db.commit(); return {"success":True}

# Edges
@edge_router.get("", response_model=List[EdgeResponse])
def list_edges(from_node_id:Optional[int]=None, to_node_id:Optional[int]=None, db:Session=Depends(get_db)):
    q=db.query(NavigationEdge)
    if from_node_id: q=q.filter(NavigationEdge.from_node_id==from_node_id)
    if to_node_id: q=q.filter(NavigationEdge.to_node_id==to_node_id)
    return q.all()
@edge_router.get("/{edge_id}", response_model=EdgeResponse)
def get_edge(edge_id:int, db:Session=Depends(get_db)):
    e=db.query(NavigationEdge).filter(NavigationEdge.id==edge_id).first()
    if not e: raise HTTPException(404, "Edge not found")
    return e
@edge_router.post("", response_model=EdgeResponse)
def create_edge(payload:EdgeCreate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    # ensure nodes exist
    if not db.query(NavigationNode).filter(NavigationNode.id==payload.from_node_id).first() or not db.query(NavigationNode).filter(NavigationNode.id==payload.to_node_id).first():
        raise HTTPException(404, "Node not found")
    # auto estimate time if not provided
    if not payload.estimated_time:
        payload.estimated_time = payload.distance / 1.4
    e=NavigationEdge(**payload.model_dump())
    db.add(e); db.commit(); db.refresh(e); return e
@edge_router.post("/bulk", response_model=List[EdgeResponse])
def bulk_edges(payload: List[EdgeCreate], db:Session=Depends(get_db), user:User=Depends(require_admin)):
    edges=[]
    for p in payload:
        if not p.estimated_time:
            p.estimated_time = p.distance/1.4
        edges.append(NavigationEdge(**p.model_dump()))
    db.add_all(edges); db.commit()
    for e in edges: db.refresh(e)
    return edges
@edge_router.put("/{edge_id}", response_model=EdgeResponse)
def update_edge(edge_id:int, payload:EdgeUpdate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    e=db.query(NavigationEdge).filter(NavigationEdge.id==edge_id).first()
    if not e: raise HTTPException(404, "Edge not found")
    for k,v in payload.model_dump(exclude_unset=True).items(): setattr(e,k,v)
    db.commit(); db.refresh(e); return e
@edge_router.delete("/{edge_id}")
def delete_edge(edge_id:int, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    e=db.query(NavigationEdge).filter(NavigationEdge.id==edge_id).first()
    if not e: raise HTTPException(404, "Edge not found")
    db.delete(e); db.commit(); return {"success":True}

# People
@person_router.get("", response_model=List[PersonResponse])
def list_people(search:Optional[str]=None, department_id:Optional[int]=None, building_id:Optional[int]=None, db:Session=Depends(get_db)):
    q=db.query(Person)
    if search:
        like=f"%{search}%"
        q=q.filter(or_(Person.name.ilike(like), Person.email.ilike(like)))
        # respect privacy: only public unless admin - but for MVP show public only to anonymous
    if department_id: q=q.filter(Person.department_id==department_id)
    if building_id: q=q.filter(Person.building_id==building_id)
    return q.all()
@person_router.get("/{person_id}", response_model=PersonResponse)
def get_person(person_id:int, db:Session=Depends(get_db), current=Depends(get_current_user_optional)):
    p=db.query(Person).filter(Person.id==person_id).first()
    if not p: raise HTTPException(404, "Person not found")
    # privacy: if not public and not admin raise 403
    if not p.is_public:
        # check if current user is admin
        if not current or getattr(current, 'role', None) and current.role.value != "ADMIN":
            raise HTTPException(403, "This person's location is private")
    return p
@person_router.post("", response_model=PersonResponse)
def create_person(payload:PersonCreate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    p=Person(**payload.model_dump())
    db.add(p); db.commit(); db.refresh(p); return p
@person_router.put("/{person_id}", response_model=PersonResponse)
def update_person(person_id:int, payload:PersonUpdate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    p=db.query(Person).filter(Person.id==person_id).first()
    if not p: raise HTTPException(404, "Person not found")
    for k,v in payload.model_dump(exclude_unset=True).items(): setattr(p,k,v)
    db.commit(); db.refresh(p); return p
@person_router.delete("/{person_id}")
def delete_person(person_id:int, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    p=db.query(Person).filter(Person.id==person_id).first()
    if not p: raise HTTPException(404, "Person not found")
    db.delete(p); db.commit(); return {"success":True}
@person_router.get("/search/by-name", response_model=List[PersonResponse])
def search_people(q:str=Query(..., min_length=1), db:Session=Depends(get_db)):
    like=f"%{q}%"
    # only public
    return db.query(Person).filter(Person.name.ilike(like), Person.is_public==True).all()

# Faculty (alias to Person where FACULTY)
@faculty_router.get("", response_model=List[PersonResponse])
def list_faculty(department_id:Optional[int]=None, building_id:Optional[int]=None, search:Optional[str]=None, db:Session=Depends(get_db)):
    q=db.query(Person).filter(Person.person_type=="FACULTY")
    if department_id: q=q.filter(Person.department_id==department_id)
    if building_id: q=q.filter(Person.building_id==building_id)
    if search:
        like=f"%{search}%"
        q=q.filter(Person.name.ilike(like))
    # privacy: public only for non-admin; allow all with is_public check later
    return [p for p in q.all() if p.is_public]

@faculty_router.get("/{faculty_id}", response_model=PersonResponse)
def get_faculty(faculty_id:int, db:Session=Depends(get_db), current=Depends(get_current_user_optional)):
    p=db.query(Person).filter(Person.id==faculty_id, Person.person_type=="FACULTY").first()
    if not p: raise HTTPException(404, "Faculty not found")
    if not p.is_public and (not current or current.role.value!="ADMIN"):
        raise HTTPException(403, "Faculty location is private")
    return p

@faculty_router.get("/search/by-name", response_model=List[PersonResponse])
def search_faculty(q:str=Query(..., min_length=1), db:Session=Depends(get_db)):
    like=f"%{q}%"
    return db.query(Person).filter(Person.person_type=="FACULTY", Person.name.ilike(like), Person.is_public==True).all()

# Schools
from app.models.school import School
from app.schemas.indoor import SchoolCreate, SchoolUpdate, SchoolResponse

@school_router.get("", response_model=List[SchoolResponse])
def list_schools(db:Session=Depends(get_db)):
    return db.query(School).all()

@school_router.get("/{school_id}", response_model=SchoolResponse)
def get_school(school_id:int, db:Session=Depends(get_db)):
    s=db.query(School).filter(School.id==school_id).first()
    if not s: raise HTTPException(404, "School not found")
    return s

@school_router.post("", response_model=SchoolResponse)
def create_school(payload:SchoolCreate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    if db.query(School).filter(School.code==payload.code).first():
        raise HTTPException(400, "School code exists")
    s=School(**payload.model_dump())
    db.add(s); db.commit(); db.refresh(s); return s

@school_router.put("/{school_id}", response_model=SchoolResponse)
def update_school(school_id:int, payload:SchoolUpdate, db:Session=Depends(get_db), user:User=Depends(require_admin)):
    s=db.query(School).filter(School.id==school_id).first()
    if not s: raise HTTPException(404, "School not found")
    for k,v in payload.model_dump(exclude_unset=True).items(): setattr(s,k,v)
    db.commit(); db.refresh(s); return s

# Timetable
def _serialize_timetable(db: Session, t):
    building = db.query(Building).filter(Building.id == t.building_id).first() if t.building_id else None
    room = db.query(Room).filter(Room.id == t.room_id).first() if t.room_id else None
    return {
        "id": t.id,
        "user_id": t.user_id,
        "day_of_week": t.day_of_week,
        "start_time": t.start_time,
        "end_time": t.end_time,
        "subject": t.subject,
        "room_id": t.room_id,
        "building_id": t.building_id,
        "room": room.room_number if room else None,
        "room_name": room.name if room else None,
        "building": building.name if building else None,
    }

@timetable_router.get("")
def list_timetable(user_id: Optional[int] = None, db: Session = Depends(get_db)):
    from app.models.indoor import Timetable
    q = db.query(Timetable)
    if user_id:
        q = q.filter(Timetable.user_id == user_id)
    return [_serialize_timetable(db, t) for t in q.all()]

@timetable_router.get("/next")
def next_class(user_id:Optional[int]=None, db:Session=Depends(get_db)):
    from app.models.indoor import Timetable
    from app.models.user import User
    # Resolve user: param or demo student
    u=None
    if user_id: u=db.query(User).filter(User.id==user_id).first()
    if not u: u=db.query(User).filter(User.email.in_(["student@muit.in","student@campusnav.edu"])).first()
    if not u: raise HTTPException(404, "User not found")
    # naive: return soonest upcoming in week (Monday)
    tts=db.query(Timetable).filter(Timetable.user_id==u.id).order_by(Timetable.day_of_week, Timetable.start_time).all()
    if not tts:
        return {"next_class": None, "message": "No upcoming classes"}
    nxt=tts[0]
    building=db.query(Building).filter(Building.id==nxt.building_id).first() if nxt.building_id else None
    room=db.query(Room).filter(Room.id==nxt.room_id).first() if nxt.room_id else None
    return {"next_class": nxt, "building": building, "room": room, "message": f"Next: {nxt.subject} at {room.room_number if room else 'TBD'} Floor {room.floor if room else ''}"}

# Indoor route
@indoor_router.post("/route", response_model=IndoorRouteResponse)
def indoor_route(payload:IndoorRouteRequest, db:Session=Depends(get_db)):
    func = a_star if payload.algorithm=="astar" else dijkstra
    result, err = func(db, payload.from_node_id, payload.to_node_id, accessible_only=payload.accessible)
    if err or not result:
        raise HTTPException(404, detail=err or "No route found")
    return IndoorRouteResponse(
        success=True,
        distance_meters=result["distance_meters"],
        duration_seconds=result["duration_seconds"],
        distance_text=format_distance(result["distance_meters"]),
        duration_text=format_duration(result["duration_seconds"]),
        floor_changes=result["floor_changes"],
        stairs_used=result["stairs_used"],
        elevator_used=result["elevator_used"],
        steps=result["steps"],
        path_node_ids=result["path_node_ids"],
        is_multibuilding=False
    )

@indoor_router.post("/multifloor-route")
def multifloor(payload: MultifloorRequest, db:Session=Depends(get_db)):
    # Resolve node ids from room if needed
    origin_node = payload.origin_node_id
    dest_node = payload.destination_node_id
    # if room ids provided, find nearest node linked to that room
    if not origin_node and payload.origin_room_id:
        n=db.query(NavigationNode).filter(NavigationNode.room_id==payload.origin_room_id).first()
        if n: origin_node=n.id
        else:
            # fallback: find node in same building/floor as room
            room=db.query(Room).filter(Room.id==payload.origin_room_id).first()
            if room:
                n=db.query(NavigationNode).filter(NavigationNode.building_id==room.building_id).first()
                if n: origin_node=n.id
    if not dest_node and payload.destination_room_id:
        n=db.query(NavigationNode).filter(NavigationNode.room_id==payload.destination_room_id).first()
        if n: dest_node=n.id
        else:
            room=db.query(Room).filter(Room.id==payload.destination_room_id).first()
            if room:
                n=db.query(NavigationNode).filter(NavigationNode.building_id==room.building_id).first()
                if n: dest_node=n.id
    # also try text search if still missing - find room by number/name
    if not origin_node and payload.origin_text:
        room=db.query(Room).filter(or_(Room.room_number.ilike(f"%{payload.origin_text}%"), Room.name.ilike(f"%{payload.origin_text}%"))).first()
        if room:
            n=db.query(NavigationNode).filter(NavigationNode.room_id==room.id).first()
            if n: origin_node=n.id
    if not dest_node and payload.destination_text:
        room=db.query(Room).filter(or_(Room.room_number.ilike(f"%{payload.destination_text}%"), Room.name.ilike(f"%{payload.destination_text}%"))).first()
        if room:
            n=db.query(NavigationNode).filter(NavigationNode.room_id==room.id).first()
            if n: dest_node=n.id
    if not origin_node or not dest_node:
        raise HTTPException(400, detail="Could not resolve origin/destination to navigation nodes. Provide origin_node_id/destination_node_id or valid room ids/text")
    # Use combined route
    result, err = get_combined_route(db, origin_node, dest_node, accessible_only=payload.accessible)
    if not result:
        # fallback try direct a_star with dijkstra
        func = dijkstra
        result, err = func(db, origin_node, dest_node, accessible_only=payload.accessible)
        if not result:
            raise HTTPException(404, detail=err or "No route found")
    return {
        "success": True,
        "distance_meters": result["distance_meters"],
        "duration_seconds": result["duration_seconds"],
        "distance_text": format_distance(result["distance_meters"]),
        "duration_text": format_duration(result["duration_seconds"]),
        "floor_changes": result["floor_changes"],
        "stairs_used": result["stairs_used"],
        "elevator_used": result["elevator_used"],
        "steps": result["steps"],
        "path_node_ids": result["path_node_ids"],
        "path_nodes": [{"id": getattr(n,'id',None), "name": getattr(n,'name',None), "x": getattr(n,'x',None), "y": getattr(n,'y',None), "building_id": getattr(n,'building_id',None), "floor_id": getattr(n,'floor_id',None), "node_type": getattr(n,'node_type',None).value if getattr(n,'node_type',None) else None} for n in result.get("path_nodes",[]) if n],
        "is_multibuilding": result.get("is_multibuilding", False)
    }

@indoor_router.get("/graph")
def get_graph(building_id:Optional[int]=None, floor_id:Optional[int]=None, db:Session=Depends(get_db)):
    q=db.query(NavigationNode)
    if building_id: q=q.filter(NavigationNode.building_id==building_id)
    if floor_id: q=q.filter(NavigationNode.floor_id==floor_id)
    nodes=q.all()
    node_ids=[n.id for n in nodes]
    if node_ids:
        edges=db.query(NavigationEdge).filter(or_(NavigationEdge.from_node_id.in_(node_ids), NavigationEdge.to_node_id.in_(node_ids))).all()
    else:
        edges=db.query(NavigationEdge).all()
    return {"nodes": nodes, "edges": edges}

# Phase 10b: Room number search
@indoor_router.get("/rooms/search")
def search_rooms(
    q: str = Query(..., min_length=1, description="Room number or name to search"),
    building_id: Optional[int] = None,
    floor_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    """Search rooms by room number or name. Returns room_number, building, floor, verification status.
    
    Indoor coordinates are shown only when available (NOT fabricated).
    Missing coordinates are reported as 'not yet surveyed'.
    """
    ilike = f"%{q}%"
    query = db.query(Room).filter(or_(
        Room.room_number.ilike(ilike),
        Room.name.ilike(ilike),
    ))
    if building_id:
        query = query.filter(Room.building_id == building_id)
    if floor_id:
        query = query.filter(Room.floor_id == floor_id)
    rooms = query.all()

    results = []
    for room in rooms:
        building = db.query(Building).filter(Building.id == room.building_id).first() if room.building_id else None
        floor = db.query(Floor).filter(Floor.id == room.floor_id).first() if room.floor_id else None
        results.append({
            "room_id": room.id,
            "room_number": room.room_number,
            "name": room.name,
            "building_id": room.building_id,
            "building_name": building.name if building else None,
            "floor_id": room.floor_id,
            "floor_number": floor.floor_number if floor else None,
            "floor_name": floor.floor_name if floor else None,
            "has_indoor_coordinates": room.x is not None and room.y is not None,
            "has_outdoor_gps": room.latitude is not None and room.longitude is not None,
            "indoor_position_status": "surveyed" if (room.x is not None and room.y is not None) else "not yet surveyed",
            "room_type": room.room_type.value if room.room_type else None,
        })
    return results
