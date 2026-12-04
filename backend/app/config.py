import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")
JWT_SECRET = os.getenv("JWT_SECRET")
FERNET_KEY = os.getenv("FERNET_KEY")
SERVER_IP = os.getenv("SERVER_IP", "127.0.0.1")
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"

JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = 30
COOKIE_NAME = "token"
API_PREFIX = "/api/v1"

for _name, _value in (
    ("DATABASE_URL", DATABASE_URL),
    ("JWT_SECRET", JWT_SECRET),
    ("FERNET_KEY", FERNET_KEY),
):
    if not _value:
        raise RuntimeError(f"{_name} is missing in .env")