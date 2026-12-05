from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.encryption import decrypt_phone, encrypt_phone
from app.models import Record, User
from app.schemas import RecordCreate, RecordUpdate, success

router = APIRouter(prefix="/records", tags=["records"])


def record_out(record: Record) -> dict:
    return {
        "id": record.id,
        "title": record.title,
        "description": record.description,
        "source_ip": record.source_ip,
        "category": record.category,
        "severity": record.severity,
        "reporter_phone": decrypt_phone(record.reporter_phone_encrypted),
        "user_id": record.user_id,
        "created_at": record.created_at.isoformat(),
    }


def get_allowed_record(record_id: int, db: Session, user: User) -> Record:
    record = db.get(Record, record_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Record not found")
    if user.role != "admin" and record.user_id != user.id:
        raise HTTPException(status_code=403, detail="Access forbidden")
    return record


@router.post("", status_code=201)
def create_record(
    payload: RecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = Record(
        title=payload.title,
        description=payload.description,
        source_ip=payload.source_ip,
        category=payload.category,
        severity=payload.severity,
        reporter_phone_encrypted=encrypt_phone(payload.reporter_phone),
        user_id=current_user.id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return success(record_out(record))


@router.get("")
def list_records(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Record).order_by(Record.id)
    if current_user.role != "admin":
        stmt = stmt.where(Record.user_id == current_user.id)
    records = db.scalars(stmt).all()
    return success([record_out(r) for r in records])


@router.get("/{record_id}")
def get_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = get_allowed_record(record_id, db, current_user)
    return success(record_out(record))


@router.put("/{record_id}")
def update_record(
    record_id: int,
    payload: RecordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = get_allowed_record(record_id, db, current_user)
    changes = payload.model_dump(exclude_none=True)
    phone = changes.pop("reporter_phone", None)
    for field, value in changes.items():
        setattr(record, field, value)
    if phone is not None:
        record.reporter_phone_encrypted = encrypt_phone(phone)
    db.commit()
    db.refresh(record)
    return success(record_out(record))


@router.delete("/{record_id}")
def delete_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = get_allowed_record(record_id, db, current_user)
    db.delete(record)
    db.commit()
    return success({"message": "Record deleted"})