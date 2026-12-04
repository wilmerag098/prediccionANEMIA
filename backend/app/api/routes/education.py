from fastapi import APIRouter, Depends, Query

from app.api.deps import enforce_default_rate_limit
from app.schemas.education import AltitudeAdjustmentResponse, EducationModuleResponse
from app.services.education_service import EducationService

router = APIRouter(prefix="/education", tags=["Módulo Educativo y Prevención"])


@router.get(
    "/guide",
    response_model=EducationModuleResponse,
    dependencies=[Depends(enforce_default_rate_limit)],
    summary="Obtener guía nutricional interactiva, suplementación y alimentos ricos en hierro según edad",
)
def get_educational_guide(
    edad_meses: int = Query(
        default=12,
        ge=1,
        le=60,
        description="Edad del niño en meses para personalizar las recomendaciones",
    ),
) -> EducationModuleResponse:
    return EducationService.get_guide_by_age(edad_meses=edad_meses)


@router.get(
    "/altitude-adjustment",
    response_model=AltitudeAdjustmentResponse,
    dependencies=[Depends(enforce_default_rate_limit)],
    summary="Calcular corrección fisiológica de hemoglobina según altitud (OMS/MINSA)",
)
def get_altitude_adjustment(
    altitud_msnm: int = Query(
        default=0,
        ge=0,
        le=5500,
        description="Altitud de la localidad en metros sobre el nivel del mar",
    ),
) -> AltitudeAdjustmentResponse:
    return EducationService.calculate_altitude_guide(altitud_msnm=altitud_msnm)
