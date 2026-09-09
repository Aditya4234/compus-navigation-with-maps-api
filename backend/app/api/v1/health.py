from fastapi import APIRouter

router = APIRouter(prefix="/health", tags=["Health"])

@router.get("")
def health_check():
    return {"status": "ok", "service": "campusnav-backend"}

@router.get("/")
def health_slash():
    return {"status": "ok", "service": "campusnav-backend"}
