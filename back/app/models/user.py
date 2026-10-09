from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator


class UserCreate(BaseModel):
    username: str = Field(
        min_length=3,
        max_length=40,
        pattern=r"^[a-zA-Z0-9_-]+$",
    )
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()


class UserLogin(BaseModel):
    email: EmailStr
    password: str

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()


class UserResponse(BaseModel):
    id: str
    username: str
    email: EmailStr | None = None
    role: str = "user"


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str = "user"

class AdminUser(BaseModel):
    id: str
    username: str
    email: EmailStr | None = None
    role: str
    widgets: int
    services: list[str]

class AdminRoleUpdate(BaseModel):
    role: Literal["user", "admin"]

class AdminStats(BaseModel):
    users: int
    admins: int
    widgets: int
    widgets_by_service: dict[str, int]
