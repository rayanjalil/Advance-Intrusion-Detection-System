from cryptography.fernet import Fernet

from app.config import FERNET_KEY

_fernet = Fernet(FERNET_KEY.encode("utf-8"))


def encrypt_phone(phone: str) -> str:
    return _fernet.encrypt(phone.encode("utf-8")).decode("utf-8")


def decrypt_phone(token: str) -> str:
    return _fernet.decrypt(token.encode("utf-8")).decode("utf-8")