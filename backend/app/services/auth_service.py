from datetime import datetime, timezone
import hashlib
import re
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import ConflictError, NotFoundError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.repositories.health_center_repository import HealthCenterRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    AvailabilityResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserProfileResponse,
)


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

    def _find_free_username_from_seed(self, seed: str) -> str:
        base = re.sub(r"[^a-z0-9._-]", "", seed.strip().lower()).strip("._-")
        if len(base) < 3:
            base = f"usr.{base}" if base else "usuario"
        candidate = base[:48]
        if not self.user_repo.get_by_username(candidate):
            return candidate
        for suffix in range(2, 500):
            attempt = f"{candidate[:44]}{suffix}"
            if not self.user_repo.get_by_username(attempt):
                return attempt
        return f"{candidate[:40]}.{int(datetime.now(timezone.utc).timestamp()) % 10000}"

    def _derive_unique_username(
        self,
        email: str,
        requested_username: Optional[str],
        username_auto: bool = False,
    ) -> str:
        if requested_username:
            cleaned = requested_username.strip().lower()
            existing = self.user_repo.get_by_username(cleaned)
            if not existing:
                return cleaned
            if not username_auto:
                suggestion = self._find_free_username_from_seed(cleaned)
                raise ConflictError(
                    f"El usuario '@{cleaned}' ya está en uso. Prueba con '@{suggestion}'."
                )
            return self._find_free_username_from_seed(cleaned)

        local_part = email.split("@")[0]
        return self._find_free_username_from_seed(local_part)

    def check_availability(
        self, email: Optional[str] = None, username: Optional[str] = None
    ) -> AvailabilityResponse:
        email_ok = True
        username_ok = True
        suggested: Optional[str] = None

        if email and "@" in email:
            email_ok = self.user_repo.get_by_email(email) is None
            if not username:
                suggested = self._find_free_username_from_seed(email.split("@")[0])

        if username and len(username.strip()) >= 3:
            cleaned = re.sub(r"[^a-z0-9._-]", "", username.strip().lower())
            if len(cleaned) >= 3:
                username_ok = self.user_repo.get_by_username(cleaned) is None
                if not username_ok:
                    suggested = self._find_free_username_from_seed(cleaned)

        return AvailabilityResponse(
            email_available=email_ok,
            username_available=username_ok,
            suggested_username=suggested,
        )

    def to_profile_response(self, user: User) -> UserProfileResponse:
        center_name = user.centro_salud.nombre if user.centro_salud else None
        return UserProfileResponse(
            id=str(user.id),
            email=user.email,
            username=user.username,
            nombre_completo=user.nombre_completo,
            rol=user.rol,
            especialidad=user.especialidad,
            centro_salud_id=str(user.centro_salud_id) if user.centro_salud_id else None,
            centro_salud_nombre=center_name,
            activo=user.activo,
            ultimo_acceso=user.ultimo_acceso,
            created_at=user.created_at,
        )

    def register(self, payload: RegisterRequest) -> TokenResponse:
        existing = self.user_repo.get_by_email(payload.email)
        if existing:
            raise ConflictError("Ya existe una cuenta registrada con este correo electrónico.")

        resolved_username = self._derive_unique_username(
            email=payload.email,
            requested_username=payload.username,
            username_auto=payload.username_auto,
        )

        if payload.centro_salud_id:
            center = self.center_repo.get_by_id(payload.centro_salud_id)
            if not center:
                raise NotFoundError("El establecimiento de salud especificado no existe.")

        resolved_name = payload.nombre_completo
        if not resolved_name:
            resolved_name = resolved_username.replace(".", " ").replace("_", " ").title()

        now = datetime.now(timezone.utc)
        new_user = User(
            email=payload.email.strip().lower(),
            username=resolved_username,
            nombre_completo=resolved_name,
            password_hash=hash_password(payload.password),
            rol=payload.rol,
            especialidad=payload.especialidad.strip(),
            colegiatura_hash=self._anonymize_license(payload.colegiatura_referencia),
            centro_salud_id=payload.centro_salud_id,
            activo=True,
            ultimo_acceso=now,
        )
        created = self.user_repo.create(new_user)
        reloaded = self.user_repo.get_by_id(created.id) or created

        settings = get_settings()
        token = create_access_token(subject=str(reloaded.id), role=reloaded.rol)
        return TokenResponse(
            access_token=token,
            expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            user=self.to_profile_response(reloaded),
        )

    def login(self, payload: LoginRequest) -> TokenResponse:
        user = self.user_repo.get_by_identifier(payload.resolved_identifier)
        if not user or not verify_password(payload.password, user.password_hash):
            raise UnauthorizedError("Usuario, correo electrónico o contraseña incorrectos.")
        if not user.activo:
            raise UnauthorizedError("La cuenta de usuario se encuentra desactivada.")

        self.user_repo.touch_last_login(user)

        settings = get_settings()
        token = create_access_token(subject=str(user.id), role=user.rol)
        return TokenResponse(
            access_token=token,
            expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            user=self.to_profile_response(user),
        )

    def request_password_recovery(self, payload: ForgotPasswordRequest) -> ForgotPasswordResponse:
        # Respuesta uniforme para proteger privacidad y evitar enumeración de cuentas
        _ = self.user_repo.get_by_identifier(payload.identifier)
        return ForgotPasswordResponse(
            status="sent",
            message=(
                "Si la cuenta existe en PrediSalud, enviamos las instrucciones de "
                "restablecimiento al correo electrónico registrado."
            ),
        )
