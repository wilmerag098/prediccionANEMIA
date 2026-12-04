import hashlib
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import ConflictError, NotFoundError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.repositories.health_center_repository import HealthCenterRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserProfileResponse


class AuthService:
    """Servicio de negocio para autenticación JWT, registro seguro y gestión de perfiles."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.user_repo = UserRepository(db)
        self.center_repo = HealthCenterRepository(db)

    @staticmethod
    def _anonymize_license(raw_license: Optional[str]) -> Optional[str]:
        if not raw_license or not raw_license.strip():
            return None
        digest = hashlib.sha256(raw_license.strip().encode("utf-8")).hexdigest()[:16]
        return f"COL-{digest.upper()}"

    def to_profile_response(self, user: User) -> UserProfileResponse:
        center_name = user.centro_salud.nombre if user.centro_salud else None
        return UserProfileResponse(
            id=user.id,
            email=user.email,
            rol=user.rol,
            especialidad=user.especialidad,
            centro_salud_id=user.centro_salud_id,
            centro_salud_nombre=center_name,
            activo=user.activo,
            created_at=user.created_at,
        )

    def register(self, payload: RegisterRequest) -> TokenResponse:
        existing = self.user_repo.get_by_email(payload.email)
        if existing:
            raise ConflictError("Ya existe una cuenta registrada con este correo electrónico.")

        if payload.centro_salud_id:
            center = self.center_repo.get_by_id(payload.centro_salud_id)
            if not center:
                raise NotFoundError("El establecimiento de salud especificado no existe.")

        new_user = User(
            email=payload.email.strip().lower(),
            password_hash=hash_password(payload.password),
            rol=payload.rol,
            especialidad=payload.especialidad.strip(),
            colegiatura_hash=self._anonymize_license(payload.colegiatura_referencia),
            centro_salud_id=payload.centro_salud_id,
            activo=True,
        )
        created = self.user_repo.create(new_user)
        reloaded = self.user_repo.get_by_id(created.id) or created

        settings = get_settings()
        token = create_access_token(subject=reloaded.id, role=reloaded.rol)
        return TokenResponse(
            access_token=token,
            expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            user=self.to_profile_response(reloaded),
        )

    def login(self, payload: LoginRequest) -> TokenResponse:
        user = self.user_repo.get_by_email(payload.email)
        if not user or not verify_password(payload.password, user.password_hash):
            raise UnauthorizedError("Correo electrónico o contraseña incorrectos.")
        if not user.activo:
            raise UnauthorizedError("La cuenta de usuario se encuentra desactivada.")

        settings = get_settings()
        token = create_access_token(subject=user.id, role=user.rol)
        return TokenResponse(
            access_token=token,
            expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            user=self.to_profile_response(user),
        )
