import socket

from fastapi import APIRouter
from sqlalchemy import text

from app.config import SERVER_IP
from app.database import engine
from app.schemas import success

router = APIRouter(tags=["system"])


@router.get("/health")
def health():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        database_ok = True
    except Exception:
        database_ok = False
    return success(
        {
            "hostname": socket.gethostname(),
            "ip": SERVER_IP,
            "database": database_ok,
        }
    )