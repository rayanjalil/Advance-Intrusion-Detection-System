import re
from ipaddress import ip_address
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

Category = Literal["brute_force", "port_scan", "suspicious_traffic", "malicious_ip"]
Severity = Literal["low", "medium", "high", "critical"]


def success(data=None):
    return {"success": True, "data": data, "error": None}


def check_password_bytes(value: str) -> str:
    if len(value.encode("utf-8")) > 72:
        raise ValueError("Password must be at most 72 bytes")
    return value


def check_ip(value):
    if value is None:
        return value
    try:
        ip_address(value)
    except ValueError:
        raise ValueError("Invalid IP address")
    return value


def check_phone(value):
    if value is None:
        return value
    if not re.fullmatch(r"\+?[0-9 \-]{7,20}", value):
        raise ValueError("Invalid phone number")
    return value


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def validate_password(cls, value):
        return check_password_bytes(value)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)

    @field_validator("password")
    @classmethod
    def validate_password(cls, value):
        return check_password_bytes(value)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8)

    @field_validator("current_password", "new_password")
    @classmethod
    def validate_password(cls, value):
        return check_password_bytes(value)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    role: str


class RoleUpdate(BaseModel):
    role: Literal["user", "admin"]


class RecordCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    source_ip: str
    category: Category
    severity: Severity
    reporter_phone: str

    @field_validator("source_ip")
    @classmethod
    def validate_ip(cls, value):
        return check_ip(value)

    @field_validator("reporter_phone")
    @classmethod
    def validate_phone(cls, value):
        return check_phone(value)


class RecordUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    source_ip: Optional[str] = None
    category: Optional[Category] = None
    severity: Optional[Severity] = None
    reporter_phone: Optional[str] = None

    @field_validator("source_ip")
    @classmethod
    def validate_ip(cls, value):
        return check_ip(value)

    @field_validator("reporter_phone")
    @classmethod
    def validate_phone(cls, value):
        return check_phone(value)