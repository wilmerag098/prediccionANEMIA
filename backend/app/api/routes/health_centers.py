from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import enforce_default_rate_limit, require_admin
from app.core.database import get_db
from app.core.exceptions import ConflictError
from app.models.health_center import HealthCenter
from app.models.user import User
from app.repositories.health_center_repository import HealthCenterRepository
from app.schemas.health_center import HealthCenterCreate, HealthCenterResponse

router = APIRouter(prefix="/health-centers", tags=["Centros de Salud (IPRESS)"])


@router.get(
    "",
    response_model=List[HealthCenterResponse],
    dependencies=[Depends(enforce_default_rate_limit)],
    summary="Listar establecimientos de salud activos",
)
def list_health_centers(db: Session = Depends(get_db)) -> List[HealthCenterResponse]:
    centers = HealthCenterRepository(db).list_active()
    return [HealthCenterResponse.model_validate(c) for c in centers]


@router.post(
    "",
    response_model=HealthCenterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar nuevo establecimiento de salud (Solo Administradores)",
)
def create_health_center(
    payload: HealthCenterCreate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> HealthCenterResponse:
    repo = HealthCenterRepository(db)
    if repo.get_by_code(payload.codigo_renipress):
        raise ConflictError("Ya existe un establecimiento con ese código RENIPRESS.")
    entity = HealthCenter(**payload.model_dump())
    created = repo.create(entity)
    return HealthCenterResponse.model_validate(created)
