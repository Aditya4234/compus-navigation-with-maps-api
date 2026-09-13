from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.database import get_db
from app.models.user import User
from app.schemas.user import UserCreate, UserLogin, UserResponse, Token, UserRole as SchemaRole
from app.core.security import (
    get_password_hash, verify_password, create_access_token,
    blacklist_token, reset_tokens, validate_password_strength,
)
from app.core.deps import get_current_user, security
from app.core.config import settings
from app.core.clerk import verify_clerk_token, verify_clerk_webhook, get_or_create_clerk_user, sync_user_from_webhook, deactivate_user
import json
import secrets
import re
from datetime import datetime, timedelta
from pydantic import BaseModel, EmailStr, Field

router = APIRouter(prefix="/auth", tags=["Auth"])

PUBLIC_ROLES = {SchemaRole.STUDENT, SchemaRole.FACULTY, SchemaRole.STAFF, SchemaRole.VISITOR}

def _email_allowed(email: str, role: SchemaRole) -> bool:
    domains = settings.allowed_email_domains
    if not domains:
        return True
    if role == SchemaRole.VISITOR:
        return True
    local_domain = email.lower().split("@")[-1]
    return local_domain in domains

def _unique_username(db: Session, base: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]", "", base)[:80] or "user"
    candidate = cleaned
    n = 1
    while db.query(User).filter(func.lower(User.username) == candidate.lower()).first():
        n += 1
        candidate = f"{cleaned}{n}"
    return candidate

@router.post("/register", response_model=Token)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    if payload.role not in PUBLIC_ROLES:
        raise HTTPException(status_code=400, detail="Cannot self-register as this role")
    if not _email_allowed(payload.email, payload.role):
        allowed = ", ".join(f"@{d}" for d in settings.allowed_email_domains)
        raise HTTPException(status_code=400, detail=f"Please use your university email ({allowed})")
    pw_err = validate_password_strength(payload.password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)
    if db.query(User).filter(func.lower(User.email) == payload.email.lower()).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    username = (payload.username or payload.email.split("@")[0]).strip()
    username = _unique_username(db, username)
    hashed = get_password_hash(payload.password)
    user = User(
        name=payload.name.strip(),
        username=username,
        email=payload.email.lower(),
        password_hash=hashed,
        role=payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(data={"sub": user.username or user.email})
    return {"access_token": token, "token_type": "bearer", "user": user}

@router.post("/login", response_model=Token)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    identifier = (payload.username or payload.email or "").strip()
    if not identifier:
        raise HTTPException(status_code=400, detail="Username or email required")
    user = (
        db.query(User).filter(func.lower(User.username) == identifier.lower()).first()
        or db.query(User).filter(func.lower(User.email) == identifier.lower()).first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    token = create_access_token(data={"sub": user.username or user.email})
    return {"access_token": token, "token_type": "bearer", "user": user}

@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)):
    return current_user

@router.post("/logout")
def logout(token_creds: HTTPAuthorizationCredentials = Depends(security), current_user: User = Depends(get_current_user)):
    blacklist_token(token_creds.credentials)
    return {"success": True, "message": "Logged out"}

@router.post("/logout-secure")
def logout_secure(token_creds: HTTPAuthorizationCredentials = Depends(security), current_user: User = Depends(get_current_user)):
    blacklist_token(token_creds.credentials)
    return {"success": True, "message": "Logged out"}

# --- Clerk session bridge (Phase 7) ---
# Frontend sends the Clerk session token after a Clerk sign-in; the backend verifies
# it against Clerk's JWKS (never trusts client headers) and returns the campus User.

class ClerkSessionRequest(BaseModel):
    token: str

@router.post("/clerk/session", response_model=Token)
def clerk_session(payload: ClerkSessionRequest, db: Session = Depends(get_db)):
    if not settings.clerk_enabled:
        raise HTTPException(status_code=400, detail="Clerk authentication is not configured")
    claims = verify_clerk_token(payload.token)
    if not claims:
        raise HTTPException(status_code=401, detail="Invalid or expired Clerk session")
    user = get_or_create_clerk_user(db, claims)
    if not user or not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return {"access_token": payload.token, "token_type": "bearer", "user": user}

@router.post("/clerk/webhook")
async def clerk_webhook(request: Request, db: Session = Depends(get_db)):
    """Receive Clerk user lifecycle events (user.created/user.updated/user.deleted).

    Configure in Clerk Dashboard -> Webhooks -> Endpoint:
        URL: https://<backend-host>/api/v1/auth/clerk/webhook
        Events: user.created, user.updated, user.deleted
    Signature is verified with CLERK_WEBHOOK_SECRET (Svix scheme).
    """
    raw_body = await request.body()
    try:
        payload = json.loads(raw_body or b"{}")
    except (ValueError, json.JSONDecodeError):
        raise HTTPException(status_code=400, detail="Invalid JSON body")

    if not verify_clerk_webhook(raw_body, request.headers):
        raise HTTPException(status_code=401, detail="Invalid webhook signature")

    event_type = payload.get("type")
    data = payload.get("data") or {}

    if event_type in ("user.created", "user.updated", "session.created"):
        sync_user_from_webhook(db, data)
    elif event_type == "user.deleted":
        deactivate_user(db, data)
    return {"success": True, "received": event_type}

class ForgotRequest(BaseModel):
    email: EmailStr

class ResetRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)

@router.post("/forgot-password")
def forgot_password(payload: ForgotRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(func.lower(User.email) == payload.email.lower()).first()
    # Always same shape to avoid email enumeration
    body = {"success": True, "message": "If that email exists, a reset token was generated"}
    if not user:
        return body
    token = secrets.token_urlsafe(32)
    exp = datetime.utcnow() + timedelta(minutes=15)
    reset_tokens[token] = {"email": user.email, "exp": exp}
    if settings.SHOW_RESET_TOKEN and not settings.is_production:
        body["reset_token"] = token
        body["message"] = "Reset token generated (valid 15 min, demo mode)"
    return body

@router.post("/reset-password")
def reset_password(payload: ResetRequest, db: Session = Depends(get_db)):
    data = reset_tokens.get(payload.token)
    if not data or data["exp"] < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired token")
    pw_err = validate_password_strength(payload.new_password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)
    user = db.query(User).filter(User.email == data["email"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.password_hash = get_password_hash(payload.new_password)
    db.commit()
    del reset_tokens[payload.token]
    return {"success": True, "message": "Password reset successful"}

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(..., min_length=8)

@router.post("/change-password")
def change_password(payload: ChangePasswordRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.old_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Old password incorrect")
    pw_err = validate_password_strength(payload.new_password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)
    current_user.password_hash = get_password_hash(payload.new_password)
    db.commit()
    return {"success": True, "message": "Password changed"}
