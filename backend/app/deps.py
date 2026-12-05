from fastapi import Depends, HTTPException

from app.models import User
from app.security import get_current_user


def require_role(*roles: str):
    def checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(status_code=403, detail="Forbidden")
        return current_user

    return checker


require_admin = require_role("admin")