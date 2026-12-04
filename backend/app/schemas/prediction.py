from datetime import datetime
import re
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


SexoLiteral = Literal["M", "F"]
LactanciaLiteral = Literal["EXCLUSIVA", "MIXTA", "COMPLEMENTARIA", "FORMULA", "DESTETADO"]
AdherenciaLiteral = Literal["ALTA", "MEDIA", "BAJA", "NO_APLICA"]
NivelRiesgoLiteral = Literal["BAJO", "MODERADO", "ALTO", "MUY_ALTO"]

ANONYMOUS_CODE_REGEX = re.compile(r"^[A-Z0-9][A-Z0-9\-_]{3,31}$")


class ZScoreEstimateRequest(BaseModel):
    """Solicitud auxiliar para estimar los 3 Z-Scores antropométricos OMS según edad, sexo, peso y talla."""

    edad_meses: int = Field(..., ge=1, le=60, description="Edad del niño o niña en meses cumplidos")
    sexo: SexoLiteral = Field(default="F", description="Sexo biológico para tablas OMS ('M' o 'F')")
    peso_kg: float = Field(..., ge=2.0, le=35.0, description="Peso corporal en kilogramos")
    talla_cm: float = Field(..., ge=45.0, le=130.0, description="Longitud o estatura en centímetros")


class ZScoreEstimateResponse(BaseModel):
    z_score_talla_edad: float
    z_score_peso_edad: float
    z_score_peso_talla: float
    estado_nutricional: str
    nota_metodologica: str


class PredictionRequest(BaseModel):
    """
    Esquema clínico validado estrictamente para el endpoint /api/predict.
    Incluye los 7 biomarcadores requeridos por modelo_xgboost_anemia.pkl y variables clínicas de contexto.
    """

    # Identificación Anonimizada (Sin nombres reales ni PII)
    paciente_id: Optional[str] = Field(
        default=None,
        description="UUID de un paciente anonimizado existente para seguimiento longitudinal",
    )
    codigo_anonimo: Optional[str] = Field(
        default=None,
        description="Código seudonimizado (ej. PAC-7A3F91C2). Prohibido ingresar nombres reales.",
    )

    # 7 Biomarcadores del Modelo XGBoost
    edad_meses: int = Field(
        ...,
        ge=1,
        le=60,
        description="Edad del niño/a en meses (1 a 60 meses; población objetivo OMS/MINSA: 6 a 59 meses)",
    )
    peso_kg: float = Field(
        ...,
        ge=2.0,
        le=35.0,
        description="Peso corporal en kilogramos (2.0 a 35.0 kg)",
    )
    talla_cm: float = Field(
        ...,
        ge=45.0,
        le=130.0,
        description="Talla o longitud en centímetros (45.0 a 130.0 cm)",
    )
    hemoglobina_madre: float = Field(
        ...,
        ge=4.0,
        le=20.0,
        description="Hemoglobina materna en g/dL (4.0 a 20.0 g/dL)",
    )
    z_score_talla_edad: float = Field(
        ...,
        ge=-6.0,
        le=6.0,
        description="Puntaje Z de Talla para la Edad (HAZ: -6.0 a +6.0 DE)",
    )
    z_score_peso_edad: float = Field(
        ...,
        ge=-6.0,
        le=6.0,
        description="Puntaje Z de Peso para la Edad (WAZ: -6.0 a +6.0 DE)",
    )
    z_score_peso_talla: float = Field(
        ...,
        ge=-6.0,
        le=6.0,
        description="Puntaje Z de Peso para la Talla (WHZ: -6.0 a +6.0 DE)",
    )

    # Campos clínicos y epidemiológicos complementarios
    sexo: SexoLiteral = Field(default="F", description="Sexo biológico ('M' masculino, 'F' femenino)")
    centro_salud_id: Optional[str] = Field(
        default=None,
        description="UUID del establecimiento de salud donde se realiza el tamizaje",
    )
    altitud_msnm: int = Field(
        default=0,
        ge=0,
        le=5500,
        description="Altitud de residencia del niño en metros sobre el nivel del mar (0 a 5500 msnm)",
    )
    lactancia_tipo: LactanciaLiteral = Field(
        default="COMPLEMENTARIA",
        description="Modalidad actual de alimentación láctea/complementaria",
    )
    recibe_suplemento_hierro: bool = Field(
        default=False,
        description="Indica si el niño recibe actualmente gotas, jarabe de hierro o micronutrientes",
    )
    adherencia_suplementacion: AdherenciaLiteral = Field(
        default="NO_APLICA",
        description="Grado de adherencia a la suplementación con hierro",
    )
    episodios_infeccion_recientes: bool = Field(
        default=False,
        description="Presencia de EDA (diarrea aguda) o IRA en los últimos 15 días",
    )
    observaciones_clinicas: Optional[str] = Field(
        default=None,
        max_length=500,
        description="Notas clínicas breves sin datos personales identificables",
    )
    guardar_en_historial: bool = Field(
        default=True,
        description="Si es True, persiste el tamizaje en el historial longitudinal del paciente",
    )

    @field_validator("codigo_anonimo")
    @classmethod
    def validate_anonymous_code(cls, value: Optional[str]) -> Optional[str]:
        if value is None or value.strip() == "":
            return None
        normalized = value.strip().upper()
        if not ANONYMOUS_CODE_REGEX.match(normalized):
            raise ValueError(
                "El código anonimizado solo permite letras mayúsculas, números y guiones (ej. PAC-8F3A29C1). "
                "Por normativa de privacidad médica no ingrese nombres reales."
            )
        return normalized

    @model_validator(mode="after")
    def validate_physiological_coherence(self) -> "PredictionRequest":
        height_m = self.talla_cm / 100.0
        bmi = self.peso_kg / (height_m * height_m)
        if bmi < 7.0 or bmi > 38.0:
            raise ValueError(
                f"Relación peso/talla fisiológicamente implausible (IMC calculado: {bmi:.1f} kg/m²). "
                "Verifique que el peso esté en kg y la talla en cm."
            )
        return self


class FeatureImpactItem(BaseModel):
    feature: str
    etiqueta: str
    valor_ingresado: float
    unidad: str
    impacto_shap: float
    direccion: Literal["AUMENTA_RIESGO", "REDUCE_RIESGO", "NEUTRO"]
    interpretacion: str


class ClinicalActionPlan(BaseModel):
    prioridad_clinica: str
    resumen_ejecutivo: str
    suplementacion_recomendada: str
    acciones_inmediatas: List[str]
    recomendaciones_nutricionales: List[str]
    alimentos_clave_hierro: List[str]
    frecuencia_seguimiento_dias: int
    alertas_clinicas: List[str]


class PredictionResponse(BaseModel):
    id: Optional[str] = None
    paciente_id: str
    codigo_anonimo: str
    centro_salud_id: Optional[str] = None
    centro_salud_nombre: Optional[str] = None

    # Diagnóstico del Modelo ML
    prediccion_anemia: bool
    probabilidad_riesgo: float = Field(..., description="Probabilidad entre 0.0 y 1.0")
    probabilidad_porcentaje: float = Field(..., description="Probabilidad expresada en porcentaje 0-100%")
    nivel_riesgo: NivelRiesgoLiteral
    diagnostico_texto: str
    semaforo_color: Literal["green", "amber", "orange", "red"]

    # Evaluación Antropométrica y de Altitud
    estado_nutricional: str
    diagnostico_talla_edad: str
    diagnostico_peso_edad: str
    diagnostico_peso_talla: str
    estado_hb_materna: str
    altitud_msnm: int
    ajuste_hb_altitud_g_dl: float
    punto_corte_hb_ajustado_nino: float

    # Biomarcadores Evaluados
    biomarcadores: Dict[str, float]

    # Explicabilidad SHAP y Plan Educativo/Correctivo
    factores_impacto: List[FeatureImpactItem]
    plan_intervencion: ClinicalActionPlan
    version_modelo: str
    created_at: datetime


class HistoryItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    paciente_id: str
    codigo_anonimo: str
    centro_salud_nombre: Optional[str] = None
    edad_meses: int
    sexo: str
    peso_kg: float
    talla_cm: float
    hemoglobina_madre: float
    z_score_talla_edad: float
    z_score_peso_edad: float
    z_score_peso_talla: float
    altitud_msnm: int
    recibe_suplemento_hierro: bool
    prediccion_anemia: bool
    probabilidad_riesgo: float
    probabilidad_porcentaje: float
    nivel_riesgo: str
    diagnostico_texto: str
    estado_nutricional: str
    factores_impacto: List[Dict[str, Any]] = []
    plan_intervencion: Dict[str, Any] = {}
    created_at: datetime


class PaginatedHistoryResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: List[HistoryItemResponse]


class LongitudinalPoint(BaseModel):
    tamizaje_id: str
    fecha: datetime
    edad_meses: int
    peso_kg: float
    talla_cm: float
    hemoglobina_madre: float
    z_score_talla_edad: float
    z_score_peso_edad: float
    z_score_peso_talla: float
    probabilidad_porcentaje: float
    nivel_riesgo: str
    recibe_suplemento_hierro: bool


class LongitudinalPatientResponse(BaseModel):
    paciente_id: str
    codigo_anonimo: str
    sexo: str
    altitud_residencia_msnm: int
    total_controles: int
    variacion_riesgo_puntos: float
    tendencia: Literal["MEJORANDO", "ESTABLE", "EMPEORANDO", "PRIMER_CONTROL"]
    controles: List[LongitudinalPoint]
