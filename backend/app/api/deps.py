from typing import Optional

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.rate_limit import rate_limit_dependency
from app.core.security import decode_access_token
from app.models.user import User
from app.repositories.user_repository import UserRepository

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Valida el encabezado Authorization: Bearer <JWT> y retorna el usuario autenticado."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError(
            "Autenticación requerida. Incluya un token Bearer JWT válido."
        )

    payload = decode_access_token(credentials.credentials)
    user_id = str(payload.get("sub", ""))
    user = UserRepository(db).get_by_id(user_id)
    if not user or not user.activo:
        raise UnauthorizedError("Usuario asociado al token no existe o está inactivo.")
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.rol != "admin":
        raise ForbiddenError("Esta operación requiere privilegios de Administrador.")
    return current_user


enforce_predict_rate_limit = rate_limit_dependency(
    scope="predict",
    max_requests_getter=lambda: get_settings().RATE_LIMIT_PREDICT_PER_MINUTE,
)

enforce_auth_rate_limit = rate_limit_dependency(
    scope="auth",
    max_requests_getter=lambda: get_settings().RATE_LIMIT_AUTH_PER_MINUTE,
)

enforce_default_rate_limit = rate_limit_dependency(
    scope="api",
    max_requests_getter=lambda: get_settings().RATE_LIMIT_DEFAULT_PER_MINUTE,
)
