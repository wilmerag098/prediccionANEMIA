from datetime import datetime, timezone
from typing import Optional
import uuid

from sqlalchemy import DateTime, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def generate_anonymous_code() -> str:
    """Genera un código clínico seudonimizado sin PII (ej. PAC-9F4B2C1A)."""
    return f"PAC-{uuid.uuid4().hex[:8].upper()}"


class AnonymizedPatient(Base):
    """
    Registro anonimizado de paciente pediátrico.
    Por cumplimiento normativo de privacidad en salud (HIPAA / Ley 29733),
    no almacena nombres reales, apellidos ni documento de identidad en texto claro.
    """

    __tablename__ = "pacientes_anonimos"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    codigo_anonimo: Mapped[str] = mapped_column(
        String(32),
        unique=True,
        nullable=False,
        index=True,
        default=generate_anonymous_code,
    )
    sexo: Mapped[str] = mapped_column(String(1), nullable=False, default="F")
    altitud_residencia_msnm: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0
    )
    centro_salud_id: Mapped[Optional[str]] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("centros_salud.id", ondelete="SET NULL"),
        nullable=True,
    )
    creado_por_id: Mapped[Optional[str]] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("usuarios.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    centro_salud = relationship("HealthCenter", back_populates="pacientes")
    predicciones = relationship(
        "ScreeningPrediction",
        back_populates="paciente",
        cascade="all, delete-orphan",
        order_by="ScreeningPrediction.created_at.desc()",
    )
