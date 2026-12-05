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

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing in .env")
if not JWT_SECRET or JWT_SECRET == "change-me":
    raise RuntimeError("JWT_SECRET is missing or still the default in .env")
if not FERNET_KEY or FERNET_KEY == "change-me":
    raise RuntimeError("FERNET_KEY is missing or still the default in .env")


class Settings:
    DATABASE_URL = DATABASE_URL
    JWT_SECRET = JWT_SECRET
    JWT_ALGORITHM = JWT_ALGORITHM
    JWT_EXPIRE_MINUTES = JWT_EXPIRE_MINUTES
    FERNET_KEY = FERNET_KEY
    SERVER_IP = SERVER_IP
    API_PREFIX = API_PREFIX
    COOKIE_NAME = COOKIE_NAME
    COOKIE_SECURE = COOKIE_SECURE


settings = Settings()