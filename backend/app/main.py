import logging
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from app.core.config import settings
from app.db.database import Base, engine, ensure_schema
from app.middleware.rate_limit import RateLimitMiddleware

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("campusnav")

from app.api import auth, locations, buildings, rooms, departments, navigation, admin, graph
from app.api.admin_quality import router as admin_quality_router
from app.api.indoor import campus_router, floor_router, zone_router, node_router, edge_router, person_router, faculty_router, school_router, timetable_router, indoor_router
from app.api.calibration import router as calibration_router
from app.api.ai_agent import router as ai_router
from app.api.location_photos import router as location_photos_router
from app.api.v1.health import router as health_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.validate_secrets()
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    logger.info("CampusNav API started env=%s", settings.APP_ENV)
    yield

app = FastAPI(
    title="CampusNav AI - Indoor+Outdoor Campus Navigation",
    version="1.0.0",
    description="Intelligent multi-floor indoor + outdoor campus navigation system combining Google Maps with custom campus digital map, navigation graph and AI agent.",
    lifespan=lifespan,
)

app.add_middleware(RateLimitMiddleware, requests_per_minute=settings.RATE_LIMIT_RPM)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    rid = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    request.state.request_id = rid
    response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    return response

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(status_code=exc.status_code, content={"success": False, "detail": exc.detail})

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    # Pydantic v2 error dicts can carry non-JSON-serializable ctx values
    # (e.g. the ValueError raised by custom validators). Sanitize so the
    # 422 response itself never crashes serialization.
    safe_errors = []
    for err in exc.errors():
        err = dict(err)
        ctx = err.get("ctx")
        if ctx:
            err["ctx"] = {
                k: v if isinstance(v, (str, int, float, bool, type(None))) else str(v)
                for k, v in dict(ctx).items()
            }
        safe_errors.append(err)
    return JSONResponse(status_code=422, content={"success": False, "detail": "Invalid request", "errors": safe_errors})

@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"success": False, "detail": "Internal server error"})

app.include_router(auth.router, prefix="/api/v1")
app.include_router(locations.router, prefix="/api/v1")
app.include_router(location_photos_router, prefix="/api/v1")
app.include_router(buildings.router, prefix="/api/v1")
app.include_router(rooms.router, prefix="/api/v1")
app.include_router(departments.router, prefix="/api/v1")
app.include_router(navigation.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")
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
app.include_router(calibration_router, prefix="/api/v1")
app.include_router(ai_router, prefix="/api/v1")
app.include_router(graph.router, prefix="/api/v1")
app.include_router(admin_quality_router, prefix="/api/v1")
app.include_router(health_router, prefix="/api/v1")

@app.get("/")
def root():
    return {"success": True, "message": "CampusNav API is running", "version": "1.0.0"}

@app.get("/health")
def health():
    return {"status": "ok", "service": "campusnav-backend"}
