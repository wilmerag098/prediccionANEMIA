from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


UserRole = Literal["admin", "personal_salud", "usuario"]


class LoginRequest(BaseModel):
    email: EmailStr = Field(..., description="Correo institucional o de usuario registrado")
    password: str = Field(..., min_length=6, max_length=128, description="Contraseña de acceso")


class RegisterRequest(BaseModel):
    email: EmailStr = Field(..., description="Correo electrónico único")
    password: str = Field(
        ...,
        min_length=8,
        max_length=128,
        description="Contraseña segura (mínimo 8 caracteres, al menos una letra y un número)",
    )
    rol: UserRole = Field(default="personal_salud", description="Rol dentro de la plataforma")
    especialidad: str = Field(
        default="Enfermería CRED / Pediatría",
        min_length=3,
        max_length=100,
        description="Área clínica o perfil del usuario",
    )
    colegiatura_referencia: Optional[str] = Field(
        default=None,
        max_length=40,
        description="Código opcional de colegiatura profesional (se almacena anonimizado)",
    )
    centro_salud_id: Optional[str] = Field(
        default=None,
        description="UUID del establecimiento de salud asignado",
    )

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, value: str) -> str:
        has_alpha = any(ch.isalpha() for ch in value)
        has_digit = any(ch.isdigit() for ch in value)
        if not (has_alpha and has_digit):
            raise ValueError("La contraseña debe incluir al menos una letra y un número.")
        return value


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    rol: str
    especialidad: str
    centro_salud_id: Optional[str] = None
    centro_salud_nombre: Optional[str] = None
    activo: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserProfileResponse
