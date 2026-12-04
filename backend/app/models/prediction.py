from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


JSONVariant = JSON().with_variant(JSONB(), "postgresql")


class ScreeningPrediction(Base):
    """Historial clínico longitudinal de tamizajes y predicciones de anemia infantil."""

    __tablename__ = "predicciones_tamizaje"
    __table_args__ = (
        Index("idx_predicciones_paciente_fecha", "paciente_id", "created_at"),
        Index("idx_predicciones_nivel_riesgo", "nivel_riesgo"),
        Index("idx_predicciones_centro_salud", "centro_salud_id"),
    )

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    paciente_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("pacientes_anonimos.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    usuario_id: Mapped[Optional[str]] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("usuarios.id", ondelete="SET NULL"),
        nullable=True,
    )
    centro_salud_id: Mapped[Optional[str]] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("centros_salud.id", ondelete="SET NULL"),
        nullable=True,
    )

    # 7 Biomarcadores Exactos del Modelo XGBoost
    edad_meses: Mapped[int] = mapped_column(Integer, nullable=False)
    peso_kg: Mapped[float] = mapped_column(Float, nullable=False)
    talla_cm: Mapped[float] = mapped_column(Float, nullable=False)
    hemoglobina_madre: Mapped[float] = mapped_column(Float, nullable=False)
    z_score_talla_edad: Mapped[float] = mapped_column(Float, nullable=False)
    z_score_peso_edad: Mapped[float] = mapped_column(Float, nullable=False)
    z_score_peso_talla: Mapped[float] = mapped_column(Float, nullable=False)

    # Contexto Clínico Complementario
    sexo: Mapped[str] = mapped_column(String(1), nullable=False, default="F")
    altitud_msnm: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    ajuste_hb_altitud: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    lactancia_tipo: Mapped[str] = mapped_column(
        String(30), nullable=False, default="COMPLEMENTARIA"
    )
    recibe_suplemento_hierro: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    adherencia_suplementacion: Mapped[str] = mapped_column(
        String(20), nullable=False, default="NO_APLICA"
    )
    episodios_infeccion_recientes: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    observaciones_clinicas: Mapped[Optional[str]] = mapped_column(
        String(500), nullable=True
    )

    # Salida del Modelo XGBoost y Plan Clínico
    prediccion_anemia: Mapped[bool] = mapped_column(Boolean, nullable=False)
    probabilidad_riesgo: Mapped[float] = mapped_column(Float, nullable=False)
    nivel_riesgo: Mapped[str] = mapped_column(String(20), nullable=False)
    diagnostico_texto: Mapped[str] = mapped_column(String(160), nullable=False)
    estado_nutricional: Mapped[str] = mapped_column(String(120), nullable=False)
    factores_impacto: Mapped[List[Dict[str, Any]]] = mapped_column(
        JSONVariant, nullable=False, default=list
    )
    plan_intervencion: Mapped[Dict[str, Any]] = mapped_column(
        JSONVariant, nullable=False, default=dict
    )
    version_modelo: Mapped[str] = mapped_column(
        String(30), nullable=False, default="XGBoost-3.4.1"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now, index=True
    )

    paciente = relationship("AnonymizedPatient", back_populates="predicciones")
    usuario = relationship("User", back_populates="predicciones")
    centro_salud = relationship("HealthCenter", back_populates="predicciones")
