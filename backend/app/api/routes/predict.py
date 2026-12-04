from typing import Any, Dict

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import enforce_predict_rate_limit, get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.prediction import (
    PredictionRequest,
    PredictionResponse,
    ZScoreEstimateRequest,
    ZScoreEstimateResponse,
)
from app.services.clinical_service import ClinicalService
from app.services.ml_service import ml_service
from app.services.prediction_service import PredictionService

router = APIRouter(prefix="/predict", tags=["Predicción Clínica XGBoost"])


@router.post(
    "",
    response_model=PredictionResponse,
    dependencies=[Depends(enforce_predict_rate_limit)],
    summary="Predecir riesgo de anemia infantil con modelo XGBoost",
)
def predict_anemia(
    payload: PredictionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PredictionResponse:
    """
    Valida estrictamente los 7 biomarcadores clínicos, ejecuta inferencia sobre
    `modelo_xgboost_anemia.pkl` mediante Joblib, calcula valores Tree-SHAP y
    retorna el diagnóstico temprano con plan preventivo/correctivo personalizado.
    """
    return PredictionService(db).create_prediction(payload, current_user)


@router.post(
    "/zscore-estimate",
    response_model=ZScoreEstimateResponse,
    dependencies=[Depends(enforce_predict_rate_limit)],
    summary="Estimar Z-Scores antropométricos OMS a partir de edad, sexo, peso y talla",
)
def estimate_zscores(
    payload: ZScoreEstimateRequest,
    _current_user: User = Depends(get_current_user),
) -> ZScoreEstimateResponse:
    return ClinicalService.estimate_who_zscores(
        edad_meses=payload.edad_meses,
        sexo=payload.sexo,
        peso_kg=payload.peso_kg,
        talla_cm=payload.talla_cm,
    )


@router.get(
    "/model-info",
    response_model=Dict[str, Any],
    summary="Consultar metadatos técnicos del modelo XGBoost cargado en memoria",
)
def get_model_metadata(
    _current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    return ml_service.get_model_info()
