from typing import List, Optional, Tuple

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.patient import AnonymizedPatient
from app.models.prediction import ScreeningPrediction


class PredictionRepository:
    """Repositorio para almacenamiento y consulta longitudinal de predicciones de anemia."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, prediction: ScreeningPrediction) -> ScreeningPrediction:
        self.db.add(prediction)
        self.db.commit()
        self.db.refresh(prediction)
        return prediction

    def get_by_id(self, prediction_id: str) -> Optional[ScreeningPrediction]:
        stmt = (
            select(ScreeningPrediction)
            .options(
                joinedload(ScreeningPrediction.paciente),
                joinedload(ScreeningPrediction.centro_salud),
            )
            .where(ScreeningPrediction.id == prediction_id)
        )
        return self.db.scalars(stmt).first()

    def list_paginated(
        self,
        page: int = 1,
        page_size: int = 15,
        nivel_riesgo: Optional[str] = None,
        codigo_anonimo: Optional[str] = None,
        centro_salud_id: Optional[str] = None,
        edad_min: Optional[int] = None,
        edad_max: Optional[int] = None,
    ) -> Tuple[int, List[ScreeningPrediction]]:
        base_stmt = (
            select(ScreeningPrediction)
            .join(AnonymizedPatient, ScreeningPrediction.paciente_id == AnonymizedPatient.id)
            .options(
                joinedload(ScreeningPrediction.paciente),
                joinedload(ScreeningPrediction.centro_salud),
            )
        )
        count_stmt = select(func.count(ScreeningPrediction.id)).join(
            AnonymizedPatient, ScreeningPrediction.paciente_id == AnonymizedPatient.id
        )

        filters = []
        if nivel_riesgo:
            filters.append(ScreeningPrediction.nivel_riesgo == nivel_riesgo.upper())
        if codigo_anonimo:
            filters.append(
                AnonymizedPatient.codigo_anonimo.ilike(f"%{codigo_anonimo.strip().upper()}%")
            )
        if centro_salud_id:
            filters.append(ScreeningPrediction.centro_salud_id == centro_salud_id)
        if edad_min is not None:
            filters.append(ScreeningPrediction.edad_meses >= edad_min)
        if edad_max is not None:
            filters.append(ScreeningPrediction.edad_meses <= edad_max)

        for flt in filters:
            base_stmt = base_stmt.where(flt)
            count_stmt = count_stmt.where(flt)

        total = int(self.db.scalar(count_stmt) or 0)
        offset = max(0, (page - 1) * page_size)
        items_stmt = (
            base_stmt.order_by(ScreeningPrediction.created_at.desc())
            .offset(offset)
            .limit(page_size)
        )
        items = list(self.db.scalars(items_stmt).all())
        return total, items

    def list_by_patient_chronological(self, patient_id: str) -> List[ScreeningPrediction]:
        stmt = (
            select(ScreeningPrediction)
            .options(joinedload(ScreeningPrediction.centro_salud))
            .where(ScreeningPrediction.paciente_id == patient_id)
            .order_by(ScreeningPrediction.created_at.asc())
        )
        return list(self.db.scalars(stmt).all())

    def list_all_with_relations(self) -> List[ScreeningPrediction]:
        stmt = (
            select(ScreeningPrediction)
            .options(
                joinedload(ScreeningPrediction.paciente),
                joinedload(ScreeningPrediction.centro_salud),
            )
            .order_by(ScreeningPrediction.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def count_all(self) -> int:
        stmt = select(func.count(ScreeningPrediction.id))
        return int(self.db.scalar(stmt) or 0)
