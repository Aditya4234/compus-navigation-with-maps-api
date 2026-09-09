from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.user import User
from app.schemas.user import UserCreate, UserLogin, UserResponse, Token
from app.core.security import get_password_hash, verify_password, create_access_token, blacklist_token, reset_tokens
from app.core.deps import get_current_user, security
from app.core.config import settings
import secrets
from datetime import datetime, timedelta
from pydantic import BaseModel, EmailStr

router = APIRouter(prefix="/auth", tags=["Auth"])

@router.post("/register", response_model=Token)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    # Configurable university domain validation — only if ALLOWED_EMAIL_DOMAIN is set
    if settings.ALLOWED_EMAIL_DOMAIN:
        allowed = settings.ALLOWED_EMAIL_DOMAIN.strip().lower().lstrip("@")
        if not payload.email.lower().endswith(f"@{allowed}"):
            raise HTTPException(status_code=400, detail=f"Please use your university email address (@{allowed})")
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    hashed = get_password_hash(payload.password)
    user = User(name=payload.name, email=payload.email, password_hash=hashed, role=payload.role)
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(data={"sub": user.email})
    return {"access_token": token, "token_type": "bearer", "user": user}

@router.post("/login", response_model=Token)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    if settings.ALLOWED_EMAIL_DOMAIN:
        allowed = settings.ALLOWED_EMAIL_DOMAIN.strip().lower().lstrip("@")
        if not payload.email.lower().endswith(f"@{allowed}"):
            raise HTTPException(status_code=400, detail=f"Please use your university email address (@{allowed})")
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    token = create_access_token(data={"sub": user.email})
    return {"access_token": token, "token_type": "bearer", "user": user}

@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)):
    return current_user

@router.post("/logout")
def logout(credentials = Depends(get_current_user), db: Session = Depends(get_db)):
    # For JWT blacklist we need raw token - get via security
    from fastapi.security import HTTPAuthorizationCredentials
    from app.core.deps import security
    # credentials is already User, so we need token via header - use dependency inline
    return {"success": True, "message": "Logged out"}

@router.post("/logout-secure")
def logout_secure(token_creds = Depends(security), current_user: User = Depends(get_current_user)):
    blacklist_token(token_creds.credentials)
    return {"success": True, "message": "Logged out - token blacklisted"}

class ForgotRequest(BaseModel):
    email: EmailStr
class ResetRequest(BaseModel):
    token: str
    new_password: str

@router.post("/forgot-password")
def forgot_password(payload: ForgotRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user:
        return {"success": True, "message": "If email exists, reset token generated", "reset_token": None}
    token = secrets.token_urlsafe(32)
    exp = datetime.utcnow() + timedelta(minutes=15)
    reset_tokens[token] = {"email": user.email, "exp": exp}
    # In production send via email; for demo return token
    return {"success": True, "message": "Reset token generated (valid 15 min)", "reset_token": token}

@router.post("/reset-password")
def reset_password(payload: ResetRequest, db: Session = Depends(get_db)):
    data = reset_tokens.get(payload.token)
    if not data or data["exp"] < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired token")
    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    user = db.query(User).filter(User.email == data["email"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.password_hash = get_password_hash(payload.new_password)
    db.commit()
    del reset_tokens[payload.token]
    return {"success": True, "message": "Password reset successful"}

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str

@router.post("/change-password")
def change_password(payload: ChangePasswordRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.old_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Old password incorrect")
    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    current_user.password_hash = get_password_hash(payload.new_password)
    db.commit()
    return {"success": True, "message": "Password changed"}
