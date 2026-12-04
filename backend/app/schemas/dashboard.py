from typing import Dict, List
from pydantic import BaseModel


class AgeGroupStat(BaseModel):
    rango_edad: str
    total_tamizajes: int
    casos_riesgo_alto: int
    porcentaje_riesgo: float
    probabilidad_promedio: float


class CenterStat(BaseModel):
    centro_nombre: str
    departamento: str
    altitud_msnm: int
    total_tamizajes: int
    porcentaje_riesgo_detectado: float


class RecentHighRiskItem(BaseModel):
    tamizaje_id: str
    paciente_id: str
    codigo_anonimo: str
    edad_meses: int
    probabilidad_porcentaje: float
    nivel_riesgo: str
    hemoglobina_madre: float
    estado_nutricional: str
    centro_salud_nombre: str
    fecha: str


class DashboardSummaryResponse(BaseModel):
    total_tamizajes: int
    total_pacientes_unicos: int
    casos_anemia_predichos: int
    porcentaje_riesgo_detectado: float
    probabilidad_promedio_porcentaje: float
    cobertura_suplementacion_porcentaje: float
    prevalencia_anemia_materna_porcentaje: float
    distribucion_riesgo: Dict[str, int]
    estadisticas_por_edad: List[AgeGroupStat]
    estadisticas_por_centro: List[CenterStat]
    alertas_prioritarias_recientes: List[RecentHighRiskItem]
    motor_bd_activo: str
    version_modelo: str
