from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.core.security import decode_token
from app.models.user import User

security = HTTPBearer()

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    token = credentials.credentials
    payload = decode_token(token)
    if payload is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authentication credentials")
    sub: str = payload.get("sub")
    if sub is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    user = db.query(User).filter((User.username == sub) | (User.email == sub)).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Inactive user")
    return user

def require_admin(current_user: User = Depends(get_current_user)):
    if current_user.role.value != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin privileges required")
    return current_user

# --- Authorization (RBAC) ---
# Authentication = who you are (JWT verified via get_current_user)
# Authorization = what you can do (role/permission checks below)

ROLE_PERMISSIONS = {
    "ADMIN":   {"*"},  # all actions
    "FACULTY": {"read:locations","read:buildings","read:rooms","read:navigation","write:departments","ai:chat"},
    "STAFF":   {"read:locations","read:buildings","read:rooms","read:navigation","ai:chat"},
    "STUDENT": {"read:locations","read:buildings","read:rooms","read:navigation","ai:chat"},
    "VISITOR": {"read:locations","read:buildings","ai:chat"},
}

def require_roles(*allowed_roles: str):
    """Authorization: allow only specific roles. Usage: Depends(require_roles('ADMIN','FACULTY'))"""
    def checker(current_user: User = Depends(get_current_user)):
        if current_user.role.value not in allowed_roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Requires one of roles: {', '.join(allowed_roles)}")
        return current_user
    return checker

def require_permissions(*perms: str):
    """Authorization: permission-based check derived from role."""
    def checker(current_user: User = Depends(get_current_user)):
        role = current_user.role.value
        granted = ROLE_PERMISSIONS.get(role, set())
        if "*" in granted:
            return current_user
        for p in perms:
            if p not in granted:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Missing permission: {p}")
        return current_user
    return checker

def require_self_or_admin(user_id: int, current_user: User = Depends(get_current_user)):
    if current_user.id != user_id and current_user.role.value != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    return current_user

def get_current_user_optional(credentials: HTTPAuthorizationCredentials = Depends(HTTPBearer(auto_error=False)), db: Session = Depends(get_db)):
    if credentials is None:
        return None
    payload = decode_token(credentials.credentials)
    if payload is None:
        return None
    sub = payload.get("sub")
    if not sub:
        return None
    user = db.query(User).filter((User.username == sub) | (User.email == sub)).first()
    return user
