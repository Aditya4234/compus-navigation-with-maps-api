from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime
from enum import Enum

class UserRole(str, Enum):
    STUDENT = "STUDENT"
    FACULTY = "FACULTY"
    STAFF = "STAFF"
    VISITOR = "VISITOR"
    ADMIN = "ADMIN"

class UserCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    username: Optional[str] = Field(None, min_length=3, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole = UserRole.STUDENT

class UserLogin(BaseModel):
    username: Optional[str] = None
    password: str
    email: Optional[str] = None

class UserResponse(BaseModel):
    id: int
    name: str
    username: Optional[str] = None
    email: str
    role: UserRole
    clerk_user_id: Optional[str] = None
    student_id: Optional[str] = None
    avatar_url: Optional[str] = None
    department_id: Optional[int] = None
    is_active: bool
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class TokenData(BaseModel):
    email: Optional[str] = None
