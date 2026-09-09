import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.db.database import Base, engine
from app.middleware.rate_limit import RateLimitMiddleware
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
from app.api import auth, locations, buildings, rooms, departments, navigation, admin
from app.api.indoor import campus_router, floor_router, zone_router, node_router, edge_router, person_router, faculty_router, school_router, timetable_router, indoor_router
from app.api.ai_agent import router as ai_router
from app.api.v1.health import router as health_router

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="CampusNav AI - Indoor+Outdoor Campus Navigation", version="1.0.0", description="Intelligent multi-floor indoor + outdoor campus navigation system combining Google Maps with custom campus digital map, navigation graph and AI agent.")

app.add_middleware(RateLimitMiddleware, requests_per_minute=120)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(locations.router, prefix="/api/v1")
app.include_router(buildings.router, prefix="/api/v1")
app.include_router(rooms.router, prefix="/api/v1")
app.include_router(departments.router, prefix="/api/v1")
app.include_router(navigation.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")
# Indoor + AI MVP
app.include_router(campus_router, prefix="/api/v1")
app.include_router(floor_router, prefix="/api/v1")
app.include_router(zone_router, prefix="/api/v1")
app.include_router(node_router, prefix="/api/v1")
app.include_router(edge_router, prefix="/api/v1")
app.include_router(person_router, prefix="/api/v1")
app.include_router(faculty_router, prefix="/api/v1")
app.include_router(school_router, prefix="/api/v1")
app.include_router(timetable_router, prefix="/api/v1")
app.include_router(indoor_router, prefix="/api/v1")
app.include_router(ai_router, prefix="/api/v1")
# Health (spec TASK 3 & 7)
app.include_router(health_router, prefix="/api/v1")

@app.get("/")
def root():
    return {"success": True, "message": "CampusNav API is running", "version": "1.0.0"}

@app.get("/health")
def health():
    return {"status": "ok", "service": "campusnav-backend"}

# Backward compat: also expose at /api/v1/health directly (duplicate of router above, kept for legacy clients)
@app.get("/api/v1/health-legacy")
def health_v1_legacy():
    return {"status": "ok", "service": "campusnav-backend"}
