from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, DateTime, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class HealthCenter(Base):
    """Entidad relacional de Establecimientos / Centros de Salud (IPRESS)."""

    __tablename__ = "centros_salud"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    codigo_renipress: Mapped[str] = mapped_column(
        String(20), unique=True, nullable=False, index=True
    )
    nombre: Mapped[str] = mapped_column(String(180), nullable=False)
    red_salud: Mapped[str] = mapped_column(String(120), nullable=False)
    departamento: Mapped[str] = mapped_column(String(80), nullable=False)
    provincia: Mapped[str] = mapped_column(String(80), nullable=False)
    distrito: Mapped[str] = mapped_column(String(80), nullable=False)
    altitud_msnm: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    categoria: Mapped[str] = mapped_column(String(15), nullable=False, default="I-3")
    activo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    usuarios = relationship("User", back_populates="centro_salud")
    pacientes = relationship("AnonymizedPatient", back_populates="centro_salud")
    predicciones = relationship("ScreeningPrediction", back_populates="centro_salud")
