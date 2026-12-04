from datetime import datetime, timezone
import logging
import threading
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
import xgboost as xgb

from app.core.config import get_settings
from app.core.exceptions import ModelInferenceError
from app.schemas.prediction import FeatureImpactItem

logger = logging.getLogger(__name__)

FEATURE_COLUMNS: List[str] = [
    "edad_meses",
    "peso_kg",
    "talla_cm",
    "hemoglobina_madre",
    "z_score_talla_edad",
    "z_score_peso_edad",
    "z_score_peso_talla",
]

FEATURE_METADATA: Dict[str, Dict[str, str]] = {
    "edad_meses": {"etiqueta": "Edad del Niño/a", "unidad": "meses"},
    "peso_kg": {"etiqueta": "Peso Corporal", "unidad": "kg"},
    "talla_cm": {"etiqueta": "Talla / Longitud", "unidad": "cm"},
    "hemoglobina_madre": {"etiqueta": "Hemoglobina Materna", "unidad": "g/dL"},
    "z_score_talla_edad": {"etiqueta": "Z-Score Talla/Edad (HAZ)", "unidad": "DE"},
    "z_score_peso_edad": {"etiqueta": "Z-Score Peso/Edad (WAZ)", "unidad": "DE"},
    "z_score_peso_talla": {"etiqueta": "Z-Score Peso/Talla (WHZ)", "unidad": "DE"},
}


class AnemiaMLService:
    """Servicio Singleton encargado de cargar en memoria y servir modelo_xgboost_anemia.pkl."""

    def __init__(self) -> None:
        self._model: Optional[Any] = None
        self._loaded_at: Optional[datetime] = None
        self._lock = threading.Lock()
        self._version_label = "XGBoost-Classifier-v1.0"

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    @property
    def version_label(self) -> str:
        return self._version_label

    def load_model(self) -> None:
        """Carga el archivo .pkl entrenado en memoria una sola vez de manera thread-safe."""
        if self._model is not None:
            return

        with self._lock:
            if self._model is not None:
                return
            settings = get_settings()
            model_path = settings.resolved_model_path
            if not model_path.exists():
                raise ModelInferenceError(
                    f"No se encontró el archivo del modelo entrenado en: {model_path}"
                )

            try:
                loaded = joblib.load(model_path)
                self._model = loaded
                self._loaded_at = datetime.now(timezone.utc)
                n_est = getattr(loaded, "n_estimators", 200)
                max_d = getattr(loaded, "max_depth", 6)
                self._version_label = f"XGBoost-{xgb.__version__} ({n_est}t/d{max_d})"
                logger.info(
                    "Modelo ML '%s' cargado exitosamente en memoria (%s).",
                    model_path.name,
                    self._version_label,
                )
            except Exception as exc:
                logger.exception("Fallo crítico cargando modelo XGBoost: %s", exc)
                raise ModelInferenceError(
                    "No fue posible inicializar el motor predictivo XGBoost."
                ) from exc

    def get_model_info(self) -> Dict[str, Any]:
        self.load_model()
        assert self._model is not None
        return {
            "model_type": type(self._model).__name__,
            "xgboost_runtime_version": xgb.__version__,
            "version_label": self._version_label,
            "n_estimators": getattr(self._model, "n_estimators", None),
            "max_depth": getattr(self._model, "max_depth", None),
            "learning_rate": getattr(self._model, "learning_rate", None),
            "objective": getattr(self._model, "objective", "binary:logistic"),
            "feature_names": FEATURE_COLUMNS,
            "loaded_at": self._loaded_at.isoformat() if self._loaded_at else None,
        }

    def predict_anemia_risk(self, biomarkers: Dict[str, float]) -> Dict[str, Any]:
        """
        Ejecuta la inferencia de riesgo de anemia infantil y extrae contribuciones exactas Tree-SHAP.
        """
        self.load_model()
        assert self._model is not None

        try:
            row = {
                "edad_meses": int(round(biomarkers["edad_meses"])),
                "peso_kg": float(biomarkers["peso_kg"]),
                "talla_cm": float(biomarkers["talla_cm"]),
                "hemoglobina_madre": float(biomarkers["hemoglobina_madre"]),
                "z_score_talla_edad": float(biomarkers["z_score_talla_edad"]),
                "z_score_peso_edad": float(biomarkers["z_score_peso_edad"]),
                "z_score_peso_talla": float(biomarkers["z_score_peso_talla"]),
            }
            df = pd.DataFrame([row], columns=FEATURE_COLUMNS)
            df["edad_meses"] = df["edad_meses"].astype(np.int64)
            for col in FEATURE_COLUMNS[1:]:
                df[col] = df[col].astype(np.float64)

            proba_matrix = self._model.predict_proba(df)
            prob_anemia = float(np.clip(proba_matrix[0, 1], 0.0, 1.0))
            pred_label = bool(int(self._model.predict(df)[0]) == 1)

            # Contribuciones exactas Tree-SHAP nativas del Booster XGBoost (log-odds)
            shap_values = self._compute_shap_contributions(df)
            feature_impacts = self._build_feature_impacts(row, shap_values)

            nivel_riesgo, semaforo_color, diagnostico_texto = self._stratify_risk(
                prob_anemia, pred_label
            )

            return {
                "prediccion_anemia": pred_label,
                "probabilidad_riesgo": round(prob_anemia, 4),
                "probabilidad_porcentaje": round(prob_anemia * 100.0, 2),
                "nivel_riesgo": nivel_riesgo,
                "semaforo_color": semaforo_color,
                "diagnostico_texto": diagnostico_texto,
                "factores_impacto": feature_impacts,
                "biomarcadores": row,
                "version_modelo": self._version_label,
            }
        except ModelInferenceError:
            raise
        except Exception as exc:
            logger.exception("Error durante inferencia del modelo XGBoost: %s", exc)
            raise ModelInferenceError(
                "Error al ejecutar la predicción con los biomarcadores proporcionados."
            ) from exc

    def _compute_shap_contributions(self, df: pd.DataFrame) -> Dict[str, float]:
        assert self._model is not None
        try:
            booster = self._model.get_booster()
            dmatrix = xgb.DMatrix(df, feature_names=FEATURE_COLUMNS)
            contribs = booster.predict(dmatrix, pred_contribs=True)[0]
            return {
                col: round(float(contribs[idx]), 4)
                for idx, col in enumerate(FEATURE_COLUMNS)
            }
        except Exception:
            return {col: 0.0 for col in FEATURE_COLUMNS}

    @staticmethod
    def _stratify_risk(prob: float, pred_label: bool) -> tuple[str, str, str]:
        if prob >= 0.75:
            return (
                "MUY_ALTO",
                "red",
                "Riesgo Muy Alto de Anemia Infantil — Evaluación y Dosaje Inmediato",
            )
        if prob >= 0.50 or pred_label:
            return (
                "ALTO",
                "orange",
                "Riesgo Alto de Anemia Infantil — Tamizaje de Hemoglobina Prioritario",
            )
        if prob >= 0.30:
            return (
                "MODERADO",
                "amber",
                "Riesgo Moderado / Preventivo — Vigilancia Nutricional Activa",
            )
        return (
            "BAJO",
            "green",
            "Riesgo Bajo de Anemia Infantil — Mantener Pautas Preventivas",
        )

    @staticmethod
    def _build_feature_impacts(
        row: Dict[str, float], shap_values: Dict[str, float]
    ) -> List[FeatureImpactItem]:
        items: List[FeatureImpactItem] = []
        for col in FEATURE_COLUMNS:
            val = float(row[col])
            shap_val = float(shap_values.get(col, 0.0))
            meta = FEATURE_METADATA[col]

            if shap_val > 0.03:
                direccion = "AUMENTA_RIESGO"
            elif shap_val < -0.03:
                direccion = "REDUCE_RIESGO"
            else:
                direccion = "NEUTRO"

            interpretacion = AnemiaMLService._interpret_biomarker(col, val, direccion)
            items.append(
                FeatureImpactItem(
                    feature=col,
                    etiqueta=meta["etiqueta"],
                    valor_ingresado=round(val, 2),
                    unidad=meta["unidad"],
                    impacto_shap=shap_val,
                    direccion=direccion,
                    interpretacion=interpretacion,
                )
            )

        items.sort(key=lambda item: abs(item.impacto_shap), reverse=True)
        return items

    @staticmethod
    def _interpret_biomarker(col: str, val: float, direccion: str) -> str:
        if col == "edad_meses":
            if 6 <= val <= 23:
                return "Ventana crítica 6–23 meses de rápido crecimiento y agotamiento de reservas fetales de hierro."
            return "Grupo preescolar con requerimiento sostenido de hierro biodisponible."
        if col == "hemoglobina_madre":
            if val < 11.0:
                return "Anemia materna moderada/severa asociada a menores reservas perinatales de hierro."
            if val < 12.0:
                return "Hemoglobina materna limítrofe (<12.0 g/dL); factor de vulnerabilidad ferropénica."
            return "Reserva materna de hemoglobina adecuada (>=12.0 g/dL)."
        if col == "peso_kg":
            return (
                "El peso actual incrementa la susceptibilidad estimada por el modelo."
                if direccion == "AUMENTA_RIESGO"
                else "Peso corporal compatible con perfil protector en relación con su edad."
            )
        if col == "talla_cm":
            return (
                "Longitud/estatura en rango de vigilancia de velocidad de crecimiento."
                if direccion == "AUMENTA_RIESGO"
                else "Crecimiento longitudinal dentro de rango protector."
            )
        if col == "z_score_talla_edad":
            if val < -2.0:
                return "Indicador antropométrico de talla baja / desnutrición crónica (< -2 DE)."
            if val < -1.0:
                return "Riesgo de talla baja (-2 a -1 DE); vigilar micronutrientes y zinc/hierro."
            return "Talla para la edad en rango antropométrico normal."
        if col == "z_score_peso_edad":
            if val < -2.0:
                return "Indicador de desnutrición global (< -2 DE); priorizar recuperación nutricional."
            return "Peso para la edad dentro de parámetros esperados OMS."
        if col == "z_score_peso_talla":
            if val < -2.0:
                return "Indicador de desnutrición aguda (< -2 DE); evaluación nutricional inmediata."
            if val > 2.0:
                return "Peso para la talla elevado (> +2 DE); cuidar densidad de hierro sin exceso calórico."
            return "Relación peso para la talla armónica."
        return "Biomarcador clínico evaluado."


ml_service = AnemiaMLService()
