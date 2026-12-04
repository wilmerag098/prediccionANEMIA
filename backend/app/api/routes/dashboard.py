from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import enforce_default_rate_limit, get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.dashboard import DashboardSummaryResponse
from app.services.dashboard_service import DashboardService

router = APIRouter(prefix="/dashboard", tags=["Dashboard Epidemiológico"])


@router.get(
    "/summary",
    response_model=DashboardSummaryResponse,
    dependencies=[Depends(enforce_default_rate_limit)],
    summary="Obtener resumen ejecutivo y métricas epidemiológicas del Dashboard Principal",
)
def get_dashboard_summary(
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    return DashboardService(db).get_summary()
