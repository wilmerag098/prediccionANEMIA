from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.health_center import HealthCenter


class HealthCenterRepository:
    """Repositorio de acceso a datos para establecimientos de salud (IPRESS)."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def list_active(self) -> List[HealthCenter]:
        stmt = (
            select(HealthCenter)
            .where(HealthCenter.activo.is_(True))
            .order_by(HealthCenter.departamento.asc(), HealthCenter.nombre.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_by_id(self, center_id: str) -> Optional[HealthCenter]:
        stmt = select(HealthCenter).where(HealthCenter.id == center_id)
        return self.db.scalars(stmt).first()

    def get_by_code(self, codigo_renipress: str) -> Optional[HealthCenter]:
        stmt = select(HealthCenter).where(HealthCenter.codigo_renipress == codigo_renipress)
        return self.db.scalars(stmt).first()

    def create(self, center: HealthCenter) -> HealthCenter:
        self.db.add(center)
        self.db.commit()
        self.db.refresh(center)
        return center
