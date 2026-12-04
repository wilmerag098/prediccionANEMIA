from typing import List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.patient import AnonymizedPatient


class PatientRepository:
    """Repositorio para gestión de pacientes anonimizados mediante UUID y código seudonimizado."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, patient_id: str) -> Optional[AnonymizedPatient]:
        stmt = select(AnonymizedPatient).where(AnonymizedPatient.id == patient_id)
        return self.db.scalars(stmt).first()

    def get_by_anonymous_code(self, codigo_anonimo: str) -> Optional[AnonymizedPatient]:
        stmt = select(AnonymizedPatient).where(
            AnonymizedPatient.codigo_anonimo == codigo_anonimo.strip().upper()
        )
        return self.db.scalars(stmt).first()

    def list_recent(self, limit: int = 50) -> List[AnonymizedPatient]:
        stmt = (
            select(AnonymizedPatient)
            .order_by(AnonymizedPatient.created_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def count_all(self) -> int:
        stmt = select(func.count(AnonymizedPatient.id))
        return int(self.db.scalar(stmt) or 0)

    def create(self, patient: AnonymizedPatient) -> AnonymizedPatient:
        self.db.add(patient)
        self.db.commit()
        self.db.refresh(patient)
        return patient
