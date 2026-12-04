from typing import List, Literal
from pydantic import BaseModel


class IronFoodItem(BaseModel):
    id: str
    nombre: str
    categoria: Literal["HIERRO_HEMINICO", "HIERRO_NO_HEMINICO", "FACILITADOR_VIT_C"]
    hierro_mg_por_100g: float
    porcion_sugerida: str
    edad_minima_meses: int
    biodisponibilidad: Literal["MUY_ALTA", "ALTA", "MEDIA"]
    preparacion_recomendada: str


class AgeNutritionStage(BaseModel):
    id: str
    rango_etiqueta: str
    edad_min_meses: int
    edad_max_meses: int
    consistencia_alimentos: str
    cantidad_por_comida: str
    frecuencia_diaria: str
    hierro_diario_requerido_mg: float
    esquema_suplementacion_preventiva: str
    esquema_tratamiento_terapeutico: str
    pautas_clave: List[str]
    signos_alarma: List[str]


class EducationModuleResponse(BaseModel):
    etapa_seleccionada: AgeNutritionStage
    todas_las_etapas: List[AgeNutritionStage]
    alimentos_ricos_hierro: List[IronFoodItem]
    combinaciones_sinergicas: List[str]
    inhibidores_absorcion_evitar: List[str]
    calendario_tamizaje_hb: List[str]


class AltitudeAdjustmentResponse(BaseModel):
    altitud_msnm: int
    ajuste_hb_g_dl: float
    corte_normal_nino_6_59m_g_dl: float
    corte_normal_gestante_g_dl: float
    corte_normal_mujer_lactante_g_dl: float
    clasificacion_hipoxia: str
    recomendacion_altitud: str
