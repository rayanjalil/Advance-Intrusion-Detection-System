from fastapi import APIRouter, Request
from app.config import settings

router = APIRouter(tags=["System"])

@router.get("/health")
def health_check():
    return {
        "success": True,
        "data": {
            "status": "healthy"
        },
        "error": None
    }

@router.get("/whoami")
def whoami(request: Request):
    client_ip = request.client.host if request.client else "unknown"
    server_ip = settings.SERVER_IP
    
    if client_ip in ("127.0.0.1", "::1", server_ip):
        connection_type = "local"
    else:
        connection_type = "remote"

    return {
        "success": True,
        "data": {
            "client_ip": client_ip,
            "server_ip": server_ip,
            "connection_type": connection_type
        },
        "error": None
    }