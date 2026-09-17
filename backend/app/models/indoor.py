from sqlalchemy import Column, Integer, String, Text, Float, Boolean, ForeignKey, DateTime, Enum, JSON, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base
import enum

# Campus hierarchy: Campus -> Building -> Floor -> Zone -> Room -> Node/Edge -> Seat

class Campus(Base):
    __tablename__ = "campuses"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    code = Column(String(50), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    address = Column(String(500), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class FloorPlanStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    IMPORTED = "IMPORTED"
    REVIEWED = "REVIEWED"
    VERIFIED = "VERIFIED"
    SUPERSEDED = "SUPERSEDED"

class Floor(Base):
    __tablename__ = "floors"
    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=False, index=True)
    floor_number = Column(Integer, nullable=False)  # 0=ground, 1=first etc
    floor_name = Column(String(100), nullable=True)  # e.g. "Ground Floor"
    map_asset = Column(String(500), nullable=True)  # SVG url or JSON asset path
    width = Column(Integer, default=1000)  # canvas width for x/y mapping
    height = Column(Integer, default=600)  # canvas height
    svg_data = Column(Text, nullable=True)  # inline SVG or JSON floor plan
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    # Phase 10: floor plan import and calibration fields
    floor_plan_storage_key = Column(String(500), nullable=True)  # server-generated file key
    floor_plan_mime = Column(String(100), nullable=True)  # image/svg+xml, image/png
    floor_plan_size_bytes = Column(Integer, nullable=True)
    calibration_data = Column(JSON, nullable=True)  # {"points": [{"canvas": [x,y], "gps": [lat,lng]}]}
    version = Column(Integer, default=1)  # floor plan version number
    verification_status = Column(Enum(FloorPlanStatus), default=FloorPlanStatus.DRAFT, nullable=False)
    imported_at = Column(DateTime(timezone=True), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    verified_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    building = relationship("Building", backref="floors_rel")

    __table_args__ = (
        UniqueConstraint("building_id", "floor_number", name="uq_floors_building_floor_number"),
    )

class Zone(Base):
    __tablename__ = "zones"
    id = Column(Integer, primary_key=True, index=True)
    floor_id = Column(Integer, ForeignKey("floors.id"), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    zone_type = Column(String(50), default="GENERAL")  # e.g. CSE Zone, Lab Zone
    x = Column(Float, nullable=True)
    y = Column(Float, nullable=True)
    width = Column(Float, nullable=True)
    height = Column(Float, nullable=True)
    description = Column(Text, nullable=True)
    floor = relationship("Floor", backref="zones")

class CalibrationPoint(Base):
    __tablename__ = "calibration_points"
    id = Column(Integer, primary_key=True, index=True)
    floor_id = Column(Integer, ForeignKey("floors.id"), nullable=False, index=True)
    identifier = Column(String(100), nullable=False)  # e.g. "CP1", "CP2"
    # GPS coordinates (WGS84)
    gps_latitude = Column(Float, nullable=False)
    gps_longitude = Column(Float, nullable=False)
    # Canvas coordinates on floor plan
    canvas_x = Column(Float, nullable=False)
    canvas_y = Column(Float, nullable=False)
    description = Column(Text, nullable=True)
    source = Column(String(100), nullable=True)  # e.g. "GPS_RECEIVER", "MANUAL"
    provenance = Column(String(50), default="UNKNOWN")  # MUIT_FIELD_SURVEY, MUIT_ADMIN_PROVIDED, IMPORTED, DEMO, SYNTHETIC_TEST, UNKNOWN
    verification_status = Column(String(20), default="UNVERIFIED")  # UNVERIFIED, VERIFIED, REJECTED
    verified_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    floor = relationship("Floor", backref="calibration_points")

    __table_args__ = (
        UniqueConstraint("floor_id", "identifier", name="uq_calibration_points_floor_identifier"),
    )

class NodeType(str, enum.Enum):
    ROOM_ENTRANCE = "ROOM_ENTRANCE"
    CORRIDOR_INTERSECTION = "CORRIDOR_INTERSECTION"
    STAIRS = "STAIRS"
    ELEVATOR = "ELEVATOR"
    ENTRANCE = "ENTRANCE"
    FACILITY = "FACILITY"
    CORRIDOR = "CORRIDOR"
    LIFT = "LIFT"
    TOILET = "TOILET"
    PARKING = "PARKING"
    OTHER = "OTHER"

class EdgeType(str, enum.Enum):
    WALKING = "WALKING"
    CORRIDOR = "CORRIDOR"
    STAIRS = "STAIRS"
    ELEVATOR = "ELEVATOR"
    OUTDOOR = "OUTDOOR"
    RAMP = "RAMP"

class NavigationNode(Base):
    __tablename__ = "navigation_nodes"
    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=True, index=True)
    floor_id = Column(Integer, ForeignKey("floors.id"), nullable=True, index=True)
    zone_id = Column(Integer, ForeignKey("zones.id"), nullable=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=True)
    # indoor coordinates on floor plan canvas (NULL until surveyed/floor-plan exists)
    x = Column(Float, nullable=True)
    y = Column(Float, nullable=True)
    # outdoor geo for building entrance nodes
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    node_type = Column(Enum(NodeType), default=NodeType.CORRIDOR, nullable=False)
    name = Column(String(200), nullable=True)
    description = Column(Text, nullable=True)
    is_accessible = Column(Boolean, default=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    building = relationship("Building", backref="nav_nodes")
    floor = relationship("Floor", backref="nav_nodes")
    room = relationship("Room", backref="nav_nodes")

class NavigationEdge(Base):
    __tablename__ = "navigation_edges"
    id = Column(Integer, primary_key=True, index=True)
    from_node_id = Column(Integer, ForeignKey("navigation_nodes.id"), nullable=False, index=True)
    to_node_id = Column(Integer, ForeignKey("navigation_nodes.id"), nullable=False, index=True)
    distance = Column(Float, nullable=True)  # meters (NULL for logical edges without measured distance)
    accessible = Column(Boolean, default=True)
    floor_change = Column(Boolean, default=False)
    estimated_time = Column(Float, nullable=True)  # seconds
    edge_type = Column(Enum(EdgeType), default=EdgeType.WALKING)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    from_node = relationship("NavigationNode", foreign_keys=[from_node_id], backref="edges_out")
    to_node = relationship("NavigationNode", foreign_keys=[to_node_id], backref="edges_in")

class PersonType(str, enum.Enum):
    FACULTY = "FACULTY"
    STAFF = "STAFF"
    STUDENT = "STUDENT"

class Person(Base):
    __tablename__ = "people"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    employee_id = Column(String(50), nullable=True, unique=True)
    designation = Column(String(100), nullable=True)  # Professor, HOD, Dean etc
    person_type = Column(Enum(PersonType), default=PersonType.FACULTY)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=True)
    floor_id = Column(Integer, ForeignKey("floors.id"), nullable=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=True)
    # seat/desk
    seat_label = Column(String(50), nullable=True)  # Desk 04
    office_coordinates = Column(String(100), nullable=True)  # x,y
    availability = Column(String(100), nullable=True)  # e.g. Mon-Fri 10-4
    profile_image = Column(String(500), nullable=True)
    email = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=True)
    is_public = Column(Boolean, default=True)  # privacy control
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    department = relationship("Department", backref="people")
    building = relationship("Building", backref="people")
    floor = relationship("Floor", backref="people")
    room = relationship("Room", backref="people")

class Seat(Base):
    __tablename__ = "seats"
    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=False)
    label = Column(String(50), nullable=False)  # Desk 04
    x = Column(Float, nullable=True)
    y = Column(Float, nullable=True)
    person_id = Column(Integer, ForeignKey("people.id"), nullable=True)
    is_occupied = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    room = relationship("Room", backref="seats")
    person = relationship("Person", backref="seats")

# Timetable and Exam for AI agent contextual tools
class Timetable(Base):
    __tablename__ = "timetables"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    day_of_week = Column(String(20), nullable=False)  # Monday
    start_time = Column(String(20), nullable=False)  # 09:00
    end_time = Column(String(20), nullable=False)  # 10:00
    subject = Column(String(200), nullable=False)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class ExamSchedule(Base):
    __tablename__ = "exam_schedules"
    id = Column(Integer, primary_key=True, index=True)
    subject = Column(String(200), nullable=False)
    date = Column(String(50), nullable=False)  # 2026-05-10
    start_time = Column(String(20), nullable=False)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

# Document embeddings placeholder for campus knowledge (Phase 2)
class CampusDocument(Base):
    __tablename__ = "campus_documents"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(500), nullable=False)
    content = Column(Text, nullable=False)
    embedding = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
