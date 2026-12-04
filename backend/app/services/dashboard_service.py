from collections import defaultdict
from typing import Dict, List

from sqlalchemy.orm import Session

from app.core.database import ACTIVE_DB_BACKEND
from app.repositories.patient_repository import PatientRepository
from app.repositories.prediction_repository import PredictionRepository
from app.schemas.dashboard import (
    AgeGroupStat,
    CenterStat,
    DashboardSummaryResponse,
    RecentHighRiskItem,
)
from app.services.ml_service import ml_service


class DashboardService:
    """Servicio analítico que calcula KPIs epidemiológicos y métricas del Dashboard Principal."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.prediction_repo = PredictionRepository(db)
        self.patient_repo = PatientRepository(db)

    def get_summary(self) -> DashboardSummaryResponse:
        records = self.prediction_repo.list_all_with_relations()
        unique_patients = self.patient_repo.count_all()
        total = len(records)

        risk_dist: Dict[str, int] = {
            "BAJO": 0,
            "MODERADO": 0,
            "ALTO": 0,
            "MUY_ALTO": 0,
        }

        if total == 0:
            return DashboardSummaryResponse(
                total_tamizajes=0,
                total_pacientes_unicos=unique_patients,
                casos_anemia_predichos=0,
                porcentaje_riesgo_detectado=0.0,
                probabilidad_promedio_porcentaje=0.0,
                cobertura_suplementacion_porcentaje=0.0,
                prevalencia_anemia_materna_porcentaje=0.0,
                distribucion_riesgo=risk_dist,
                estadisticas_por_edad=[],
                estadisticas_por_centro=[],
                alertas_prioritarias_recientes=[],
                motor_bd_activo=ACTIVE_DB_BACKEND,
                version_modelo=ml_service.version_label,
            )

        predicted_positive = 0
        prob_sum = 0.0
        supplemented_count = 0
        maternal_anemia_count = 0

        age_buckets = {
            "6–11 meses": {"min": 1, "max": 11, "rows": []},
            "12–23 meses": {"min": 12, "max": 23, "rows": []},
            "24–35 meses": {"min": 24, "max": 35, "rows": []},
            "36–60 meses": {"min": 36, "max": 60, "rows": []},
        }
        center_buckets: Dict[str, dict] = defaultdict(
            lambda: {"departamento": "General", "altitud": 0, "total": 0, "positivos": 0}
        )

        for rec in records:
            risk_dist[rec.nivel_riesgo] = risk_dist.get(rec.nivel_riesgo, 0) + 1
            is_high = rec.prediccion_anemia or rec.nivel_riesgo in ("ALTO", "MUY_ALTO")
            if is_high:
                predicted_positive += 1
            prob_sum += rec.probabilidad_riesgo * 100.0
            if rec.recibe_suplemento_hierro:
                supplemented_count += 1
            if rec.hemoglobina_madre < 12.0:
                maternal_anemia_count += 1

            for label, bucket in age_buckets.items():
                if bucket["min"] <= rec.edad_meses <= bucket["max"]:
                    bucket["rows"].append(rec)
                    break

            c_name = (
                rec.centro_salud.nombre
                if rec.centro_salud
                else "Atención Extramural / General"
            )
            c_dep = rec.centro_salud.departamento if rec.centro_salud else "Nacional"
            c_alt = rec.centro_salud.altitud_msnm if rec.centro_salud else rec.altitud_msnm
            center_buckets[c_name]["departamento"] = c_dep
            center_buckets[c_name]["altitud"] = c_alt
            center_buckets[c_name]["total"] += 1
            if is_high:
                center_buckets[c_name]["positivos"] += 1

        age_stats: List[AgeGroupStat] = []
        for label, bucket in age_buckets.items():
            rows = bucket["rows"]
            b_total = len(rows)
            if b_total == 0:
                age_stats.append(
                    AgeGroupStat(
                        rango_edad=label,
                        total_tamizajes=0,
                        casos_riesgo_alto=0,
                        porcentaje_riesgo=0.0,
                        probabilidad_promedio=0.0,
                    )
                )
            else:
                high_cnt = sum(
                    1
                    for r in rows
                    if r.prediccion_anemia or r.nivel_riesgo in ("ALTO", "MUY_ALTO")
                )
                avg_prob = sum(r.probabilidad_riesgo * 100.0 for r in rows) / b_total
                age_stats.append(
                    AgeGroupStat(
                        rango_edad=label,
                        total_tamizajes=b_total,
                        casos_riesgo_alto=high_cnt,
                        porcentaje_riesgo=round((high_cnt / b_total) * 100.0, 1),
                        probabilidad_promedio=round(avg_prob, 1),
                    )
                )

        center_stats: List[CenterStat] = [
            CenterStat(
                centro_nombre=name,
                departamento=info["departamento"],
                altitud_msnm=info["altitud"],
                total_tamizajes=info["total"],
                porcentaje_riesgo_detectado=round(
                    (info["positivos"] / info["total"]) * 100.0, 1
                ),
            )
            for name, info in center_buckets.items()
        ]
        center_stats.sort(key=lambda item: item.porcentaje_riesgo_detectado, reverse=True)

        priority_alerts: List[RecentHighRiskItem] = []
        for rec in records:
            if rec.nivel_riesgo in ("ALTO", "MUY_ALTO") or rec.prediccion_anemia:
                priority_alerts.append(
                    RecentHighRiskItem(
                        tamizaje_id=rec.id,
                        paciente_id=rec.paciente_id,
                        codigo_anonimo=(
                            rec.paciente.codigo_anonimo if rec.paciente else "PAC-ANON"
                        ),
                        edad_meses=rec.edad_meses,
                        probabilidad_porcentaje=round(rec.probabilidad_riesgo * 100.0, 1),
                        nivel_riesgo=rec.nivel_riesgo,
                        hemoglobina_madre=rec.hemoglobina_madre,
                        estado_nutricional=rec.estado_nutricional,
                        centro_salud_nombre=(
                            rec.centro_salud.nombre if rec.centro_salud else "General"
                        ),
                        fecha=rec.created_at.isoformat(),
                    )
                )
            if len(priority_alerts) >= 6:
                break

        return DashboardSummaryResponse(
            total_tamizajes=total,
            total_pacientes_unicos=unique_patients,
            casos_anemia_predichos=predicted_positive,
            porcentaje_riesgo_detectado=round((predicted_positive / total) * 100.0, 1),
            probabilidad_promedio_porcentaje=round(prob_sum / total, 1),
            cobertura_suplementacion_porcentaje=round(
                (supplemented_count / total) * 100.0, 1
            ),
            prevalencia_anemia_materna_porcentaje=round(
                (maternal_anemia_count / total) * 100.0, 1
            ),
            distribucion_riesgo=risk_dist,
            estadisticas_por_edad=age_stats,
            estadisticas_por_centro=center_stats,
            alertas_prioritarias_recientes=priority_alerts,
            motor_bd_activo=ACTIVE_DB_BACKEND,
            version_modelo=ml_service.version_label,
        )
