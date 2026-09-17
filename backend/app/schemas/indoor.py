from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from enum import Enum

# Campus
class CampusCreate(BaseModel):
    name: str
    code: str
    description: Optional[str]=None
    latitude: float
    longitude: float
    address: Optional[str]=None
    is_active: bool=True

class CampusUpdate(BaseModel):
    name: Optional[str]=None
    code: Optional[str]=None
    description: Optional[str]=None
    latitude: Optional[float]=None
    longitude: Optional[float]=None
    address: Optional[str]=None
    is_active: Optional[bool]=None

class CampusResponse(BaseModel):
    id:int; name:str; code:str; description:Optional[str]=None; latitude:float; longitude:float; address:Optional[str]=None; is_active:bool; created_at:Optional[datetime]=None
    class Config: from_attributes=True

# Floor
class FloorPlanStatus(str, Enum):
    DRAFT="DRAFT"; IMPORTED="IMPORTED"; REVIEWED="REVIEWED"; VERIFIED="VERIFIED"; SUPERSEDED="SUPERSEDED"

class FloorCreate(BaseModel):
    building_id: int
    floor_number: int
    floor_name: Optional[str]=None
    map_asset: Optional[str]=None
    width: int=1000
    height: int=600
    svg_data: Optional[str]=None
    description: Optional[str]=None
    is_active: bool=True

class FloorUpdate(BaseModel):
    building_id: Optional[int]=None
    floor_number: Optional[int]=None
    floor_name: Optional[str]=None
    map_asset: Optional[str]=None
    width: Optional[int]=None
    height: Optional[int]=None
    svg_data: Optional[str]=None
    description: Optional[str]=None
    is_active: Optional[bool]=None
    calibration_data: Optional[dict]=None
    verification_status: Optional[FloorPlanStatus]=None

class FloorResponse(BaseModel):
    id:int; building_id:int; floor_number:int; floor_name:Optional[str]=None; map_asset:Optional[str]=None; width:int; height:int; svg_data:Optional[str]=None; description:Optional[str]=None; is_active:bool
    floor_plan_storage_key:Optional[str]=None; floor_plan_mime:Optional[str]=None; floor_plan_size_bytes:Optional[int]=None
    calibration_data:Optional[dict]=None; version:int=1; verification_status:str="DRAFT"
    imported_at:Optional[datetime]=None; verified_at:Optional[datetime]=None; created_at:Optional[datetime]=None
    class Config: from_attributes=True

# Zone
class ZoneCreate(BaseModel):
    floor_id:int; name:str; zone_type:Optional[str]="GENERAL"; x:Optional[float]=None; y:Optional[float]=None; width:Optional[float]=None; height:Optional[float]=None; description:Optional[str]=None
class ZoneUpdate(BaseModel):
    floor_id:Optional[int]=None; name:Optional[str]=None; zone_type:Optional[str]=None; x:Optional[float]=None; y:Optional[float]=None; width:Optional[float]=None; height:Optional[float]=None; description:Optional[str]=None
class ZoneResponse(BaseModel):
    id:int; floor_id:int; name:str; zone_type:Optional[str]=None; x:Optional[float]=None; y:Optional[float]=None; width:Optional[float]=None; height:Optional[float]=None; description:Optional[str]=None
    class Config: from_attributes=True

# Calibration Point
class CalibrationPointCreate(BaseModel):
    floor_id: int
    identifier: str
    gps_latitude: float
    gps_longitude: float
    canvas_x: float
    canvas_y: float
    description: Optional[str] = None
    source: Optional[str] = None
    provenance: str = "UNKNOWN"
    verification_status: str = "UNVERIFIED"

class CalibrationPointUpdate(BaseModel):
    identifier: Optional[str] = None
    gps_latitude: Optional[float] = None
    gps_longitude: Optional[float] = None
    canvas_x: Optional[float] = None
    canvas_y: Optional[float] = None
    description: Optional[str] = None
    source: Optional[str] = None
    provenance: Optional[str] = None
    verification_status: Optional[str] = None

class CalibrationPointResponse(BaseModel):
    id: int; floor_id: int; identifier: str; gps_latitude: float; gps_longitude: float
    canvas_x: float; canvas_y: float; description: Optional[str] = None
    source: Optional[str] = None; provenance: str = "UNKNOWN"; verification_status: str = "UNVERIFIED"
    verified_by: Optional[int] = None; verified_at: Optional[datetime] = None
    is_active: bool = True; created_at: Optional[datetime] = None
    class Config: from_attributes = True

# Node
class NodeType(str, Enum):
    ROOM_ENTRANCE="ROOM_ENTRANCE"; CORRIDOR_INTERSECTION="CORRIDOR_INTERSECTION"; STAIRS="STAIRS"; ELEVATOR="ELEVATOR"; ENTRANCE="ENTRANCE"; FACILITY="FACILITY"; CORRIDOR="CORRIDOR"; LIFT="LIFT"; TOILET="TOILET"; PARKING="PARKING"; OTHER="OTHER"
class EdgeType(str, Enum):
    WALKING="WALKING"; CORRIDOR="CORRIDOR"; STAIRS="STAIRS"; ELEVATOR="ELEVATOR"; OUTDOOR="OUTDOOR"; RAMP="RAMP"

class NodeCreate(BaseModel):
    building_id:Optional[int]=None; floor_id:Optional[int]=None; zone_id:Optional[int]=None; room_id:Optional[int]=None; x:Optional[float]=None; y:Optional[float]=None; latitude:Optional[float]=None; longitude:Optional[float]=None; node_type:NodeType=NodeType.CORRIDOR; name:Optional[str]=None; description:Optional[str]=None; is_accessible:bool=True; is_active:bool=True
class NodeUpdate(BaseModel):
    building_id:Optional[int]=None; floor_id:Optional[int]=None; zone_id:Optional[int]=None; room_id:Optional[int]=None; x:Optional[float]=None; y:Optional[float]=None; latitude:Optional[float]=None; longitude:Optional[float]=None; node_type:Optional[NodeType]=None; name:Optional[str]=None; description:Optional[str]=None; is_accessible:Optional[bool]=None; is_active:Optional[bool]=None
class NodeResponse(BaseModel):
    id:int; building_id:Optional[int]=None; floor_id:Optional[int]=None; zone_id:Optional[int]=None; room_id:Optional[int]=None; x:Optional[float]=None; y:Optional[float]=None; latitude:Optional[float]=None; longitude:Optional[float]=None; node_type:NodeType; name:Optional[str]=None; description:Optional[str]=None; is_accessible:bool; is_active:bool; created_at:Optional[datetime]=None
    class Config: from_attributes=True

# Edge
class EdgeCreate(BaseModel):
    from_node_id:int; to_node_id:int; distance:float; accessible:bool=True; floor_change:bool=False; estimated_time:Optional[float]=None; edge_type:EdgeType=EdgeType.WALKING; is_active:bool=True
class EdgeUpdate(BaseModel):
    from_node_id:Optional[int]=None; to_node_id:Optional[int]=None; distance:Optional[float]=None; accessible:Optional[bool]=None; floor_change:Optional[bool]=None; estimated_time:Optional[float]=None; edge_type:Optional[EdgeType]=None; is_active:Optional[bool]=None
class EdgeResponse(BaseModel):
    id:int; from_node_id:int; to_node_id:int; distance:float; accessible:bool; floor_change:bool; estimated_time:Optional[float]=None; edge_type:EdgeType; is_active:bool; created_at:Optional[datetime]=None
    class Config: from_attributes=True

# School
class SchoolCreate(BaseModel):
    name:str; code:str; description:Optional[str]=None; dean_name:Optional[str]=None; contact:Optional[str]=None; email:Optional[str]=None; status:Optional[str]="active"
class SchoolUpdate(BaseModel):
    name:Optional[str]=None; code:Optional[str]=None; description:Optional[str]=None; dean_name:Optional[str]=None; contact:Optional[str]=None; email:Optional[str]=None; status:Optional[str]=None
class SchoolResponse(BaseModel):
    id:int; name:str; code:str; description:Optional[str]=None; dean_name:Optional[str]=None; contact:Optional[str]=None; email:Optional[str]=None; status:Optional[str]=None; created_at:Optional[datetime]=None
    class Config: from_attributes=True

# Person (Faculty)
class PersonType(str, Enum):
    FACULTY="FACULTY"; STAFF="STAFF"; STUDENT="STUDENT"
class PersonCreate(BaseModel):
    name:str; employee_id:Optional[str]=None; designation:Optional[str]=None; person_type:PersonType=PersonType.FACULTY; department_id:Optional[int]=None; building_id:Optional[int]=None; floor_id:Optional[int]=None; room_id:Optional[int]=None; seat_label:Optional[str]=None; office_coordinates:Optional[str]=None; availability:Optional[str]=None; profile_image:Optional[str]=None; email:Optional[str]=None; phone:Optional[str]=None; is_public:bool=True; description:Optional[str]=None
class PersonUpdate(BaseModel):
    name:Optional[str]=None; employee_id:Optional[str]=None; designation:Optional[str]=None; person_type:Optional[PersonType]=None; department_id:Optional[int]=None; building_id:Optional[int]=None; floor_id:Optional[int]=None; room_id:Optional[int]=None; seat_label:Optional[str]=None; office_coordinates:Optional[str]=None; availability:Optional[str]=None; profile_image:Optional[str]=None; email:Optional[str]=None; phone:Optional[str]=None; is_public:Optional[bool]=None; description:Optional[str]=None
class PersonResponse(BaseModel):
    id:int; name:str; employee_id:Optional[str]=None; designation:Optional[str]=None; person_type:PersonType; department_id:Optional[int]=None; building_id:Optional[int]=None; floor_id:Optional[int]=None; room_id:Optional[int]=None; seat_label:Optional[str]=None; office_coordinates:Optional[str]=None; availability:Optional[str]=None; profile_image:Optional[str]=None; email:Optional[str]=None; phone:Optional[str]=None; is_public:bool; description:Optional[str]=None; created_at:Optional[datetime]=None
    class Config: from_attributes=True

# Indoor routing
class IndoorRouteRequest(BaseModel):
    from_node_id:int; to_node_id:int; accessible:bool=False; algorithm:Optional[str]="astar"  # astar or dijkstra
class IndoorRouteResponse(BaseModel):
    success:bool; distance_meters:float; duration_seconds:float; distance_text:str; duration_text:str; floor_changes:int; stairs_used:bool; elevator_used:bool; steps:List[dict]; path_node_ids:List[int]; is_multibuilding:Optional[bool]=False
class MultifloorRequest(BaseModel):
    origin_room_id:Optional[int]=None; destination_room_id:Optional[int]=None; origin_node_id:Optional[int]=None; destination_node_id:Optional[int]=None; origin_text:Optional[str]=None; destination_text:Optional[str]=None; accessible:bool=False; algorithm:Optional[str]="astar"

# Timetable
class TimetableCreate(BaseModel):
    user_id:Optional[int]=None; day_of_week:str; start_time:str; end_time:str; subject:str; room_id:Optional[int]=None; building_id:Optional[int]=None
class TimetableResponse(BaseModel):
    id:int; user_id:Optional[int]=None; day_of_week:str; start_time:str; end_time:str; subject:str; room_id:Optional[int]=None; building_id:Optional[int]=None; created_at:Optional[datetime]=None
    class Config: from_attributes=True
class ExamCreate(BaseModel):
    subject:str; date:str; start_time:str; room_id:Optional[int]=None; building_id:Optional[int]=None; description:Optional[str]=None
class ExamResponse(BaseModel):
    id:int; subject:str; date:str; start_time:str; room_id:Optional[int]=None; building_id:Optional[int]=None; description:Optional[str]=None; created_at:Optional[datetime]=None
    class Config: from_attributes=True
