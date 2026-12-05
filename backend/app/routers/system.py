import socket

from fastapi import APIRouter, Request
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


@router.get("/whoami")
def whoami(request: Request):
    client_ip = request.client.host if request.client else "unknown"
    if client_ip in ("127.0.0.1", "::1", SERVER_IP):
        connection_type = "local"
    else:
        connection_type = "remote"
    return success(
        {
            "client_ip": client_ip,
            "server_ip": SERVER_IP,
            "connection_type": connection_type,
        }
    )