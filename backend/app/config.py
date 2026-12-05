import os
from dotenv import load_dotenv

load_dotenv(dotenv_path="../.env")

DATABASE_URL: str = os.getenv("DATABASE_URL")
JWT_SECRET: str = os.getenv("JWT_SECRET")
JWT_ALGORITHM: str = "HS256"
JWT_EXPIRE_MINUTES: int = 60
FERNET_KEY: str = os.getenv("FERNET_KEY")
SERVER_IP: str = os.getenv("SERVER_IP", "127.0.0.1")
API_PREFIX: str = "/api/v1"
COOKIE_NAME: str = "token"
COOKIE_SECURE: bool = os.getenv("COOKIE_SECURE", "false").lower() == "true"

if not DATABASE_URL or "USER" in DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing in .env")
if not JWT_SECRET or JWT_SECRET == "change-me":
    raise RuntimeError("JWT_SECRET is missing or using default in .env")
if not FERNET_KEY or FERNET_KEY == "change-me":
    raise RuntimeError("FERNET_KEY is missing or using default in .env")

class Settings:
    DATABASE_URL: str = DATABASE_URL
    JWT_SECRET: str = JWT_SECRET
    JWT_ALGORITHM: str = JWT_ALGORITHM
    JWT_EXPIRE_MINUTES: int = JWT_EXPIRE_MINUTES
    FERNET_KEY: str = FERNET_KEY
    SERVER_IP: str = SERVER_IP
    API_PREFIX: str = API_PREFIX
    COOKIE_NAME: str = COOKIE_NAME
    COOKIE_SECURE: bool = COOKIE_SECURE

settings = Settings()