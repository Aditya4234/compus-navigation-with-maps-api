from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.db.database import Base, engine
from app.api import auth, locations, buildings, rooms, departments, navigation, admin

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="CampusNav API", version="1.0.0", description="Campus Navigation System API")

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

@app.get("/")
def root():
    return {"success": True, "message": "CampusNav API is running", "version": "1.0.0"}

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/api/v1/health")
def health_v1():
    return {"status": "ok", "message": "CampusNav API v1"}
