from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import enforce_auth_rate_limit, get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import (
    AvailabilityResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserProfileResponse,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Autenticación y Seguridad JWT"])


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(enforce_auth_rate_limit)],
    summary="Autenticar personal de salud o usuario por usuario/correo y emitir JWT",
)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    return AuthService(db).login(payload)


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_auth_rate_limit)],
    summary="Registrar nueva cuenta de personal de salud o usuario",
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    return AuthService(db).register(payload)


@router.post(
    "/forgot-password",
    response_model=ForgotPasswordResponse,
    dependencies=[Depends(enforce_auth_rate_limit)],
    summary="Solicitar enlace de recuperación de contraseña",
)
def forgot_password(
    payload: ForgotPasswordRequest, db: Session = Depends(get_db)
) -> ForgotPasswordResponse:
    return AuthService(db).request_password_recovery(payload)


@router.get(
    "/check-availability",
    response_model=AvailabilityResponse,
    summary="Verificar disponibilidad de correo o nombre de usuario antes de registrar",
)
def check_availability(
    email: Optional[str] = Query(default=None, max_length=160),
    username: Optional[str] = Query(default=None, max_length=60),
    db: Session = Depends(get_db),
) -> AvailabilityResponse:
    return AuthService(db).check_availability(email=email, username=username)


@router.get(
    "/me",
    response_model=UserProfileResponse,
    summary="Obtener perfil del usuario autenticado actual",
)
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    return AuthService(db).to_profile_response(current_user)
