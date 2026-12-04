from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import enforce_default_rate_limit, enforce_predict_rate_limit, get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.prediction import (
    HistoryItemResponse,
    LongitudinalPatientResponse,
    PaginatedHistoryResponse,
    PredictionRequest,
    PredictionResponse,
)
from app.services.prediction_service import PredictionService

router = APIRouter(prefix="/history", tags=["Historial Clínico Longitudinal"])


@router.get(
    "",
    response_model=PaginatedHistoryResponse,
    dependencies=[Depends(enforce_default_rate_limit)],
    summary="Listar historial paginado de tamizajes y predicciones anonimizadas",
)
def list_history(
    page: int = Query(default=1, ge=1, description="Número de página"),
    page_size: int = Query(default=15, ge=1, le=100, description="Registros por página"),
    nivel_riesgo: Optional[str] = Query(
        default=None, description="Filtrar por BAJO, MODERADO, ALTO o MUY_ALTO"
    ),
    codigo_anonimo: Optional[str] = Query(
        default=None, description="Buscar por código anonimizado PAC-XXXX"
    ),
    centro_salud_id: Optional[str] = Query(
        default=None, description="Filtrar por UUID de establecimiento de salud"
    ),
    edad_min: Optional[int] = Query(default=None, ge=1, le=60),
    edad_max: Optional[int] = Query(default=None, ge=1, le=60),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedHistoryResponse:
    return PredictionService(db).get_paginated_history(
        page=page,
        page_size=page_size,
        nivel_riesgo=nivel_riesgo,
        codigo_anonimo=codigo_anonimo,
        centro_salud_id=centro_salud_id,
        edad_min=edad_min,
        edad_max=edad_max,
    )


@router.post(
    "",
    response_model=PredictionResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_predict_rate_limit)],
    summary="Evaluar y registrar un nuevo control longitudinal en el historial clínico",
)
def save_prediction_to_history(
    payload: PredictionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PredictionResponse:
    payload_copy = payload.model_copy(update={"guardar_en_historial": True})
    return PredictionService(db).create_prediction(payload_copy, current_user)


@router.get(
    "/patient/{patient_identifier}",
    response_model=LongitudinalPatientResponse,
    dependencies=[Depends(enforce_default_rate_limit)],
    summary="Obtener curva de evolución longitudinal de un paciente anonimizado (UUID o código PAC)",
)
def get_patient_longitudinal(
    patient_identifier: str,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LongitudinalPatientResponse:
    return PredictionService(db).get_patient_longitudinal_history(patient_identifier)


@router.get(
    "/{prediction_id}",
    response_model=HistoryItemResponse,
    dependencies=[Depends(enforce_default_rate_limit)],
    summary="Consultar detalle completo de un tamizaje específico por UUID",
)
def get_history_item(
    prediction_id: str,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HistoryItemResponse:
    return PredictionService(db).get_prediction_detail(prediction_id)
