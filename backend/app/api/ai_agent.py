from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, Dict
from app.db.database import get_db
from app.services.ai_agent import ai_agent_process

router = APIRouter(prefix="/ai", tags=["AI Agent"])

class AgentRequest(BaseModel):
    query: str
    current_location: Optional[Dict[str,float]]=None
    current_latitude: Optional[float]=None
    current_longitude: Optional[float]=None

class AgentResponse(BaseModel):
    success: bool=True
    intent: str
    response: str
    tool: Optional[str]=None
    data: Optional[dict]=None

@router.post("/chat", response_model=dict)
def chat(payload: AgentRequest, db: Session=Depends(get_db)):
    cl = payload.current_location
    if not cl and payload.current_latitude and payload.current_longitude:
        cl={"latitude": payload.current_latitude, "longitude": payload.current_longitude}
    res = ai_agent_process(db, payload.query, current_location=cl)
    # normalize to spec flow
    return {
        "success": True,
        "intent": res.get("intent"),
        "query": res.get("query"),
        "tool": res.get("tool"),
        "response": res.get("response"),
        "location": res.get("location"),
        "room": res.get("room"),
        "building": res.get("building"),
        "person": res.get("person"),
        "route": res.get("route"),
        "outdoor": res.get("outdoor"),
        "origin_text": res.get("origin_text"),
        "destination_text": res.get("destination_text"),
        "raw": res
    }

@router.get("/tools")
def list_tools():
    return {
        "tools": [
            "search_campus_location()", "get_building()", "get_floor()", "get_room()", "get_person_location()", "get_current_location()", "find_nearby_places()", "get_outdoor_route()", "get_indoor_route()", "get_multifloor_route()", "get_student_timetable()", "get_exam_schedule()"
        ],
        "description": "Controlled AI navigation tools per CampusNav spec"
    }

# Timetable / Exam stubs (could be replaced with real DB)
@router.get("/timetable")
def get_timetable(user_id: Optional[int]=None, db: Session=Depends(get_db)):
    from app.models.indoor import Timetable
    q=db.query(Timetable)
    if user_id: q=q.filter(Timetable.user_id==user_id)
    return q.all()
@router.get("/exams")
def get_exams(db: Session=Depends(get_db)):
    from app.models.indoor import ExamSchedule
    return db.query(ExamSchedule).all()
