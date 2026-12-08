from datetime import datetime
import re
from typing import Any, Literal, Optional
import unicodedata
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field, TypeAdapter, field_validator, model_validator


UserRole = Literal["admin", "personal_salud", "usuario"]
_EMAIL_ADAPTER = TypeAdapter(EmailStr)
_USERNAME_PATTERN = re.compile(r"^[a-zA-Z0-9._-]+$")


def _sanitize_username_token(raw: str) -> str:
    """Normaliza tildes y espacios para formar un identificador de usuario limpio."""
    decomposed = unicodedata.normalize("NFKD", raw.strip().lower())
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    spaced_to_dot = re.sub(r"\s+", ".", ascii_only)
    cleaned = re.sub(r"[^a-z0-9._-]", "", spaced_to_dot)
    cleaned = re.sub(r"\.{2,}", ".", cleaned).strip("._-")
    return cleaned[:60]


class LoginRequest(BaseModel):
    email: Optional[str] = Field(
        default=None,
        max_length=160,
        description="Usuario o correo electrónico registrado",
    )
    identifier: Optional[str] = Field(
        default=None,
        max_length=160,
        description="Alias alternativo para usuario o correo electrónico",
    )
    password: str = Field(..., min_length=6, max_length=128, description="Contraseña de acceso")

    @model_validator(mode="after")
    def validate_identifier(self) -> "LoginRequest":
        raw = (self.identifier or self.email or "").strip()
        if len(raw) < 3:
            raise ValueError("Ingrese un usuario o correo electrónico válido (mínimo 3 caracteres).")
        if "@" in raw:
            validated_email = str(_EMAIL_ADAPTER.validate_python(raw)).lower()
            self.email = validated_email
            self.identifier = validated_email
        else:
            normalized_user = _sanitize_username_token(raw)
            if len(normalized_user) < 3 or not _USERNAME_PATTERN.match(normalized_user):
                raise ValueError(
                    "El nombre de usuario debe tener al menos 3 caracteres (letras, números, punto o guion)."
                )
            self.email = normalized_user
            self.identifier = normalized_user
        return self

    @property
    def resolved_identifier(self) -> str:
        return (self.identifier or self.email or "").strip().lower()


class RegisterRequest(BaseModel):
    email: EmailStr = Field(..., description="Correo electrónico único")
    username: Optional[str] = Field(
        default=None,
        max_length=60,
        description="Nombre de usuario opcional para ingreso rápido",
    )
    username_auto: bool = Field(
        default=False,
        description="Indica si el nombre de usuario fue sugerido automáticamente",
    )
    nombre_completo: Optional[str] = Field(
        default=None,
        max_length=120,
        description="Nombre completo del profesional o usuario",
    )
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

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email_before(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("username", mode="before")
    @classmethod
    def validate_username_format(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        raw = str(value).strip()
        if not raw:
            return None
        cleaned = _sanitize_username_token(raw)
        if len(cleaned) < 3:
            raise ValueError("El nombre de usuario debe tener al menos 3 caracteres válidos.")
        return cleaned

    @field_validator("nombre_completo", mode="before")
    @classmethod
    def validate_full_name(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = " ".join(str(value).strip().split())
        if not cleaned:
            return None
        if len(cleaned) < 2:
            raise ValueError("El nombre completo debe tener al menos 2 caracteres.")
        return cleaned[:120]

    @field_validator("colegiatura_referencia", mode="before")
    @classmethod
    def normalize_license(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned if cleaned else None

    @field_validator("centro_salud_id", mode="before")
    @classmethod
    def normalize_center_uuid(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if not cleaned:
            return None
        try:
            return str(uuid.UUID(cleaned))
        except ValueError as exc:
            raise ValueError("El identificador del centro de salud no es un UUID válido.") from exc

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, value: str) -> str:
        has_alpha = any(ch.isalpha() for ch in value)
        has_digit = any(ch.isdigit() for ch in value)
        if not (has_alpha and has_digit):
            raise ValueError("La contraseña debe incluir al menos una letra y un número.")
        return value


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(
        ...,
        min_length=3,
        max_length=160,
        description="Usuario o correo electrónico asociado a la cuenta",
    )

    @field_validator("identifier")
    @classmethod
    def normalize_identifier(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if "@" in cleaned:
            return str(_EMAIL_ADAPTER.validate_python(cleaned)).lower()
        sanitized = _sanitize_username_token(cleaned)
        if len(sanitized) < 3:
            raise ValueError("Ingrese un usuario o correo electrónico con formato válido.")
        return sanitized


class ForgotPasswordResponse(BaseModel):
    status: str = "sent"
    message: str


class AvailabilityResponse(BaseModel):
    email_available: bool = True
    username_available: bool = True
    suggested_username: Optional[str] = None


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    username: Optional[str] = None
    nombre_completo: Optional[str] = None
    rol: str
    especialidad: str
    centro_salud_id: Optional[str] = None
    centro_salud_nombre: Optional[str] = None
    activo: bool
    ultimo_acceso: Optional[datetime] = None
    created_at: datetime

    @field_validator("id", mode="before")
    @classmethod
    def coerce_id_to_str(cls, value: Any) -> str:
        return str(value)

    @field_validator("centro_salud_id", mode="before")
    @classmethod
    def coerce_optional_uuid_to_str(cls, value: Any) -> Optional[str]:
        return str(value) if value is not None else None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserProfileResponse
