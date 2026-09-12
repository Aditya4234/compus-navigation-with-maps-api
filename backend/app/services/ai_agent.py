from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Dict, Any, List
from app.models.location import Location
from app.models.building import Building
from app.models.room import Room
from app.models.department import Department
from app.models.indoor import Person, NavigationNode, Campus, Floor
from app.services.maps_service import haversine
from app.services.indoor_service import get_combined_route, a_star
import re
import httpx
import logging
from app.core.config import settings
logger = logging.getLogger(__name__)

# Controlled tools per spec
def search_campus_location(db: Session, query: str) -> List[Location]:
    q = f"%{query}%"
    return db.query(Location).filter(or_(Location.name.ilike(q), Location.description.ilike(q), Location.category.ilike(q)) if False else or_(Location.name.ilike(q), Location.description.ilike(q))).filter(Location.is_active==True).limit(10).all()
    # also try category manually below
def get_building(db: Session, building_id: int):
    return db.query(Building).filter(Building.id==building_id).first()
def get_floor(db: Session, floor_id: int):
    return db.query(Floor).filter(Floor.id==floor_id).first()
def get_room(db: Session, room_id: int):
    return db.query(Room).filter(Room.id==room_id).first()
def get_person_location(db: Session, name: str):
    like=f"%{name}%"
    return db.query(Person).filter(Person.name.ilike(like), Person.is_public==True).all()
def find_nearby_places(db: Session, lat: float, lng: float, radius: float=500):
    locs=db.query(Location).filter(Location.is_active==True).all()
    res=[]
    for l in locs:
        d=haversine(lat,lng,l.latitude,l.longitude)
        if d<=radius:
            res.append((d,l))
    res.sort(key=lambda x:x[0])
    return [l for _,l in res[:10]]
def get_outdoor_route_stub():
    return "Use POST /navigation/route for outdoor"
def get_indoor_route_stub():
    return "Use POST /indoor/route"
def get_multifloor_route_stub():
    return "Use POST /indoor/multifloor-route"

def detect_intent(text: str) -> str:
    t=text.lower()
    # priority: timetable / exam before generic where is
    if "timetable" in t or "next class" in t:
        return "timetable"
    if "exam" in t:
        return "exam"
    if any(w in t for w in ["how to reach","how do i go","route","directions","take me","navigate"]):
        return "navigate"
    # check from X to Y pattern also navigate
    if " from " in t and " to " in t:
        return "navigate"
    if "nearby" in t or "near me" in t:
        return "nearby"
    if any(w in t for w in ["where is","find","locate","which floor"]):
        if any(p in t for p in ["professor","dr.","sir","faculty","teacher"]):
            return "find_person"
        return "find_location"
    return "search"

def campus_search(db: Session, query: str):
    # try person first if query looks like name
    persons=get_person_location(db, query)
    if persons:
        return {"type":"person","results":persons}
    # Tokenize query: remove stop words
    stop = {"where","is","the","a","an","how","do","i","reach","take","me","to","my","next","class","which","floor","find","locate","show","tell","going","go","from","in","of","at","on","ai"}
    tokens = [t.lower().strip("?.,") for t in re.split(r"\W+", query) if t and t.lower() not in stop and len(t)>=3]
    # special handling: if query mentions AI, map to lab
    if "ai lab" in query.lower() or (query.lower().strip().endswith("ai lab?") or "artificial intelligence" in query.lower()):
        # try to return any lab as AI lab placement
        tokens.append("laboratory")
    like=f"%{query}%"
    qlower=query.lower()
    all_locs=db.query(Location).filter(Location.is_active==True).all()
    matched=[]
    # First try direct substring (original query inside name)
    for l in all_locs:
        if qlower in l.name.lower() or (l.description and qlower in l.description.lower()) or qlower in l.category.value.lower():
            matched.append(l)
    # If not matched, try token matching (token appears in location name/category)
    if not matched and tokens:
        for l in all_locs:
            name_low=l.name.lower()
            cat_low=l.category.value.lower()
            desc_low=(l.description or "").lower()
            for tok in tokens:
                if tok in name_low or tok in cat_low or tok in desc_low:
                    if l not in matched:
                        matched.append(l)
                    break
    # also try room
    rooms=[]
    # token based room search
    if tokens:
        for tok in tokens:
            rs=db.query(Room).filter(or_(Room.room_number.ilike(f"%{tok}%"), Room.name.ilike(f"%{tok}%"))).all()
            for r in rs:
                if r not in rooms:
                    rooms.append(r)
    else:
        rooms=db.query(Room).filter(or_(Room.room_number.ilike(like), Room.name.ilike(like))).all()
    buildings=[]
    if tokens:
        for tok in tokens:
            bs=db.query(Building).filter(or_(Building.name.ilike(f"%{tok}%"), Building.code.ilike(f"%{tok}%"))).all()
            for b in bs:
                if b not in buildings:
                    buildings.append(b)
    else:
        buildings=db.query(Building).filter(or_(Building.name.ilike(like), Building.code.ilike(like))).all()
    return {"type":"campus","locations":matched, "rooms":rooms, "buildings":buildings}

def resolve_room(db: Session, text: str):
    # try exact room_number
    m=re.search(r'[A-Z]-?\d{2,3}', text.upper())
    if m:
        room=db.query(Room).filter(Room.room_number.ilike(f"%{m.group(0)}%")).first()
        if room: return room
    # try name contains
    like=f"%{text}%"
    room=db.query(Room).filter(Room.name.ilike(like)).first()
    return room

def ai_agent_process(db: Session, user_query: str, current_location: Dict[str,float]=None) -> Dict[str,Any]:
    intent=detect_intent(user_query)
    # step: campus search -> resolve building/floor/room -> determine indoor/outdoor -> select tool -> execute -> validate -> generate response
    result: Dict[str,Any] = {"intent":intent, "query":user_query}
    # extract possible origin/destination for navigate intent like "from A-101 to B-204"
    if intent=="navigate":
        # parse from X to Y
        m=re.search(r'from\s+(.+?)\s+to\s+(.+)', user_query, re.IGNORECASE)
        if m:
            orig_text=m.group(1).strip()
            dest_text=m.group(2).strip()
            result["origin_text"]=orig_text
            result["destination_text"]=dest_text
            # attempt to resolve to nodes
            o_room=resolve_room(db, orig_text)
            d_room=resolve_room(db, dest_text)
            # also search locations
            o_loc=db.query(Location).filter(Location.name.ilike(f"%{orig_text}%")).first()
            d_loc=db.query(Location).filter(Location.name.ilike(f"%{dest_text}%")).first()
            # if we have rooms, resolve nodes
            o_node=None; d_node=None
            if o_room:
                n=db.query(NavigationNode).filter(NavigationNode.room_id==o_room.id).first()
                if n: o_node=n.id
                else:
                    # fallback: any node in building floor
                    n=db.query(NavigationNode).filter(NavigationNode.building_id==o_room.building_id).first()
                    if n: o_node=n.id
            elif o_loc:
                # find node for building
                n=db.query(NavigationNode).filter(NavigationNode.building_id==o_loc.building_id).first()
                if n: o_node=n.id
            if d_room:
                n=db.query(NavigationNode).filter(NavigationNode.room_id==d_room.id).first()
                if n: d_node=n.id
                else:
                    n=db.query(NavigationNode).filter(NavigationNode.building_id==d_room.building_id).first()
                    if n: d_node=n.id
            elif d_loc:
                n=db.query(NavigationNode).filter(NavigationNode.building_id==d_loc.building_id).first()
                if n: d_node=n.id
            if o_node and d_node:
                route, err = get_combined_route(db, o_node, d_node)
                if route:
                    result["tool"]="get_multifloor_route"
                    result["route"]={
                        "distance_text": f"{route['distance_meters']:.0f} m",
                        "duration_text": f"{int(route['duration_seconds']//60)} min",
                        "steps": route["steps"],
                        "floor_changes": route["floor_changes"],
                        "path_node_ids": route["path_node_ids"]
                    }
                    result["response"]=f"Route from {orig_text} to {dest_text}: {len(route['steps'])} steps, {route['distance_meters']:.0f} m, {int(route['duration_seconds']//60)} min. Floor changes: {route['floor_changes']}. Follow the indoor navigation steps and outdoor segment if required."
                    return result
                else:
                    result["route_error"]=err
            # fallback outdoor via lat lng if we have locations
            if o_loc and d_loc:
                result["tool"]="get_outdoor_route"
                result["outdoor"]={"origin": {"lat":o_loc.latitude,"lng":o_loc.longitude}, "destination": {"lat":d_loc.latitude,"lng":d_loc.longitude}}
                result["response"]=f"Outdoor route from {o_loc.name} to {d_loc.name} can be viewed on the map. For precise indoor steps, ensure indoor graph is configured for both buildings."
                return result
            result["response"]=f"I understood you want to go from '{orig_text}' to '{dest_text}', but I couldn't fully resolve the locations to the navigation graph. Please check room numbers like A-101 or B-204 in the campus builder."
            return result

    if intent in ("timetable","exam"):
        from app.models.indoor import Timetable as TT, ExamSchedule as ES
        if intent=="timetable":
            # demo: fetch Monday classes for student (or current user if provided)
            # try to find student user timetable
            from app.models.user import User
            stu=db.query(User).filter(User.email.in_(["student@muit.in","student@campusnav.edu"])).first()
            tts=db.query(TT).filter(TT.user_id==stu.id if stu else True).limit(3).all()
            if tts:
                lines=[]
                for t in tts:
                    b=db.query(Building).filter(Building.id==t.building_id).first() if t.building_id else None
                    r=db.query(Room).filter(Room.id==t.room_id).first() if t.room_id else None
                    lines.append(f"{t.day_of_week} {t.start_time}-{t.end_time} {t.subject} at {r.room_number if r else ''} {b.name if b else ''}")
                result["tool"]="get_student_timetable"
                result["response"]=f"Your next classes: " + "; ".join(lines) + ". You can ask for navigation to any room."
                return result
            result["response"]="No timetable found. Please contact admin to add your schedule."
            return result
        if intent=="exam":
            ex=db.query(ES).all()
            if ex:
                lines=[f"{e.subject} on {e.date} at {e.start_time}" for e in ex[:3]]
                result["tool"]="get_exam_schedule"
                result["response"]="Upcoming exams: " + "; ".join(lines)
                return result
            result["response"]="No exams scheduled."
            return result

    if intent=="find_person":
        # extract name after "where is" or "professor"
        name_query=user_query
        # simple extract last 2 words?
        m=re.search(r'(?:where is|professor|dr\.?)\s+(.+)', user_query, re.IGNORECASE)
        if m:
            name_query=m.group(1).strip(" ?")
        persons=get_person_location(db, name_query)
        if not persons:
            # try broader words
            persons=get_person_location(db, user_query.split()[-1])
        if persons:
            p=persons[0]
            b=db.query(Building).filter(Building.id==p.building_id).first() if p.building_id else None
            r=db.query(Room).filter(Room.id==p.room_id).first() if p.room_id else None
            result["tool"]="get_person_location"
            result["person"]={"name":p.name, "building": b.name if b else None, "room": r.room_number if r else None, "floor": r.floor if r else None, "seat": p.seat_label}
            result["response"]=f"{p.name} is in {b.name if b else 'campus'}{f', Room {r.room_number}' if r else ''}{f', Floor {r.floor}' if r and r.floor else ''}{f', {p.seat_label}' if p.seat_label else ''}. {p.description or ''}".strip()
            return result
        result["response"]="I couldn't find that person. Make sure the name is correct and their location is marked as public."
        return result

    # default search flow
    search_res=campus_search(db, user_query)
    if search_res.get("type")=="person":
        p=search_res["results"][0]
        b=db.query(Building).filter(Building.id==p.building_id).first() if p.building_id else None
        r=db.query(Room).filter(Room.id==p.room_id).first() if p.room_id else None
        result["tool"]="get_person_location"
        result["response"]=f"{p.name} is located at {b.name if b else 'campus'}{f' {r.room_number}' if r else ''}."
        result["person"]=p
        return result
    # campus locations/rooms/buildings
    locs=search_res.get("locations",[])
    rooms=search_res.get("rooms",[])
    buildings=search_res.get("buildings",[])
    if locs:
        l=locs[0]
        b=db.query(Building).filter(Building.id==l.building_id).first() if l.building_id else None
        result["tool"]="search_campus_location"
        result["location"]={"id":l.id,"name":l.name,"category":l.category.value,"latitude":l.latitude,"longitude":l.longitude,"building": b.name if b else None,"floor": l.floor}
        # check if indoor node exists for this location
        indoor_info=""
        if l.building_id:
            floor=db.query(Floor).filter(Floor.building_id==l.building_id).first()
            if floor:
                indoor_info=f" Indoor map available: {floor.floor_name or f'Floor {floor.floor_number}'} in {b.name if b else 'building'}."
        result["response"]=f"{l.name} ({l.category.value}) is located at {b.name if b else 'campus'}{f', {l.floor}' if l.floor else ''} — {l.description or ''}.{indoor_info} You can view it on the map or get directions via Navigation.".strip()
        result["is_indoor"]=bool(l.building_id)
        return result
    if rooms:
        r=rooms[0]
        b=db.query(Building).filter(Building.id==r.building_id).first() if r.building_id else None
        fl=db.query(Floor).filter(Floor.id==r.floor_id).first() if getattr(r,'floor_id',None) else None
        result["tool"]="get_room"
        result["room"]={"id":r.id,"room_number":r.room_number,"name":r.name,"building": b.name if b else None,"floor": r.floor}
        result["response"]=f"{r.room_number} — {r.name or ''} is in {b.name if b else 'building'}, Floor {r.floor}. {r.description or ''} {f'Indoor map: {fl.floor_name}' if fl else ''}".strip()
        return result
    if buildings:
        b=buildings[0]
        result["tool"]="get_building"
        result["building"]={"id":b.id,"name":b.name,"code":b.code}
        result["response"]=f"{b.name} ({b.code}) is located at {b.latitude:.5f}, {b.longitude:.5f}. {b.description or ''}"
        return result
    result["response"]="I couldn't find that campus location. Try searching for Central Library, DBMS Laboratory B-204, Administration Office, or Hostel. Use the map filters for category search."
    result["tool"]="search_campus_location"
    # Local LLM fallback: try Ollama if enabled, otherwise return rule-based response
    if settings.LOCAL_LLM_ENABLED:
        llm_answer = _call_local_llm(user_query, intent, result["response"])
        if llm_answer:
            result["response"] = llm_answer
            result["tool"] = "local_llm"
    return result


def _call_local_llm(query: str, intent: str, fallback: str) -> str | None:
    """Call Ollama local model (http://localhost:11434). Returns None on failure."""
    try:
        prompt = f"You are CampusNav AI, a helpful campus navigation assistant for MUIT University. Intent: {intent}. User query: {query}. Context fallback: {fallback}. Answer concisely and helpfully about campus navigation, locations, or directions. If you don't know exact location, guide user how to use the campus map."
        resp = httpx.post(
            f"{settings.OLLAMA_URL}/api/generate",
            json={"model": settings.OLLAMA_MODEL, "prompt": prompt, "stream": False},
            timeout=15,
        )
        if resp.status_code == 200:
            return resp.json().get("response", "").strip() or None
    except Exception as e:
        logger.warning(f"Local LLM call failed: {e}")
    return None
