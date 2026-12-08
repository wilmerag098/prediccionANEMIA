from datetime import datetime, timezone
from typing import Optional
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    """Entidad de Usuarios (Personal de Salud, Administradores y Usuarios Comunitarios)."""

    __tablename__ = "usuarios"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    email: Mapped[str] = mapped_column(
        String(160), unique=True, nullable=False, index=True
    )
    username: Mapped[Optional[str]] = mapped_column(
        String(60), unique=True, nullable=True, index=True
    )
    nombre_completo: Mapped[Optional[str]] = mapped_column(
        String(120), nullable=True
    )
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    rol: Mapped[str] = mapped_column(
        String(30), nullable=False, default="personal_salud"
    )
    especialidad: Mapped[str] = mapped_column(
        String(100), nullable=False, default="Enfermería CRED / Pediatría"
    )
    colegiatura_hash: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    centro_salud_id: Mapped[Optional[str]] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("centros_salud.id", ondelete="SET NULL"),
        nullable=True,
    )
    activo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    ultimo_acceso: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now, onupdate=_utc_now
    )

    centro_salud = relationship("HealthCenter", back_populates="usuarios")
    predicciones = relationship("ScreeningPrediction", back_populates="usuario")
