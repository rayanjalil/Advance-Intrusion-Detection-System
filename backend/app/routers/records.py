from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app.models import Record, User
from app.deps import get_current_user
from app.utils.encryption import encrypt_phone, decrypt_phone

router = APIRouter(prefix="/records", tags=["Records"])

class RecordCreate(BaseModel):
    title: str
    description: Optional[str] = None
    source_ip: str
    category: str = Field(..., description="brute_force, port_scan, suspicious_traffic, or malicious_ip")
    severity: str = Field(..., description="low, medium, high, or critical")
    reporter_phone: str

class RecordUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    source_ip: Optional[str] = None
    category: Optional[str] = None
    severity: Optional[str] = None
    reporter_phone: Optional[str] = None

@router.post("/", status_code=status.HTTP_201_CREATED)
def create_record(
    payload: RecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    encrypted_phone = encrypt_phone(payload.reporter_phone)
    new_record = Record(
        title=payload.title,
        description=payload.description,
        source_ip=payload.source_ip,
        category=payload.category,
        severity=payload.severity,
        reporter_phone_encrypted=encrypted_phone,
        user_id=current_user.id
    )
    db.add(new_record)
    db.commit()
    db.refresh(new_record)

    return {
        "success": True,
        "data": {
            "id": new_record.id,
            "title": new_record.title,
            "description": new_record.description,
            "source_ip": new_record.source_ip,
            "category": new_record.category,
            "severity": new_record.severity,
            "reporter_phone": payload.reporter_phone,
            "user_id": new_record.user_id,
            "created_at": new_record.created_at
        },
        "error": None
    }

@router.get("/", status_code=status.HTTP_200_OK)
def get_records(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == "admin":
        records = db.query(Record).all()
    else:
        records = db.query(Record).filter(Record.user_id == current_user.id).all()

    results = []
    for r in records:
        plain_phone = decrypt_phone(r.reporter_phone_encrypted)
        results.append({
            "id": r.id,
            "title": r.title,
            "description": r.description,
            "source_ip": r.source_ip,
            "category": r.category,
            "severity": r.severity,
            "reporter_phone": plain_phone,
            "user_id": r.user_id,
            "created_at": r.created_at
        })

    return {
        "success": True,
        "data": results,
        "error": None
    }

@router.get("/{record_id}", status_code=status.HTTP_200_OK)
def get_single_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = db.query(Record).filter(Record.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found")

    if current_user.role != "admin" and record.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")

    plain_phone = decrypt_phone(record.reporter_phone_encrypted)
    return {
        "success": True,
        "data": {
            "id": record.id,
            "title": record.title,
            "description": record.description,
            "source_ip": record.source_ip,
            "category": record.category,
            "severity": record.severity,
            "reporter_phone": plain_phone,
            "user_id": record.user_id,
            "created_at": record.created_at
        },
        "error": None
    }

@router.put("/{record_id}", status_code=status.HTTP_200_OK)
def update_record(
    record_id: int,
    payload: RecordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = db.query(Record).filter(Record.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found")

    if current_user.role != "admin" and record.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")

    if payload.title is not None:
        record.title = payload.title
    if payload.description is not None:
        record.description = payload.description
    if payload.source_ip is not None:
        record.source_ip = payload.source_ip
    if payload.category is not None:
        record.category = payload.category
    if payload.severity is not None:
        record.severity = payload.severity
    if payload.reporter_phone is not None:
        record.reporter_phone_encrypted = encrypt_phone(payload.reporter_phone)

    db.commit()
    db.refresh(record)

    plain_phone = decrypt_phone(record.reporter_phone_encrypted)
    return {
        "success": True,
        "data": {
            "id": record.id,
            "title": record.title,
            "description": record.description,
            "source_ip": record.source_ip,
            "category": record.category,
            "severity": record.severity,
            "reporter_phone": plain_phone,
            "user_id": record.user_id,
            "created_at": record.created_at
        },
        "error": None
    }

@router.delete("/{record_id}", status_code=status.HTTP_200_OK)
def delete_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = db.query(Record).filter(Record.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found")

    if current_user.role != "admin" and record.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")

    db.delete(record)
    db.commit()

    return {
        "success": True,
        "message": "Record successfully deleted",
        "error": None
    }