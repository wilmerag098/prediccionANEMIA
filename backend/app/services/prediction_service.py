from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.models.patient import AnonymizedPatient, generate_anonymous_code
from app.models.prediction import ScreeningPrediction
from app.models.user import User
from app.repositories.health_center_repository import HealthCenterRepository
from app.repositories.patient_repository import PatientRepository
from app.repositories.prediction_repository import PredictionRepository
from app.schemas.prediction import (
    HistoryItemResponse,
    LongitudinalPatientResponse,
    LongitudinalPoint,
    PaginatedHistoryResponse,
    PredictionRequest,
    PredictionResponse,
)
from app.services.clinical_service import ClinicalService
from app.services.ml_service import ml_service


class PredictionService:
    """
    Servicio central que orquesta:
    1. Anonimización y vinculación longitudinal del paciente mediante UUID.
    2. Inferencia en memoria del modelo XGBoost + valores SHAP.
    3. Evaluación nutricional, ajuste de altitud y plan preventivo/correctivo.
    4. Persistencia relacional e historial longitudinal.
    """

    def __init__(self, db: Session) -> None:
        self.db = db
        self.patient_repo = PatientRepository(db)
        self.prediction_repo = PredictionRepository(db)
        self.center_repo = HealthCenterRepository(db)

    def _resolve_or_create_patient(
        self, payload: PredictionRequest, current_user: Optional[User]
    ) -> AnonymizedPatient:
        if payload.paciente_id:
            patient = self.patient_repo.get_by_id(payload.paciente_id)
            if not patient:
                raise NotFoundError(
                    f"No se encontró el paciente anonimizado con UUID '{payload.paciente_id}'."
                )
            return patient

        if payload.codigo_anonimo:
            existing = self.patient_repo.get_by_anonymous_code(payload.codigo_anonimo)
            if existing:
                return existing

        center_id = payload.centro_salud_id or (
            current_user.centro_salud_id if current_user else None
        )
        code = payload.codigo_anonimo or generate_anonymous_code()
        while self.patient_repo.get_by_anonymous_code(code) is not None:
            code = generate_anonymous_code()

        patient = AnonymizedPatient(
            codigo_anonimo=code,
            sexo=payload.sexo,
            altitud_residencia_msnm=payload.altitud_msnm,
            centro_salud_id=center_id,
            creado_por_id=current_user.id if current_user else None,
        )
        return self.patient_repo.create(patient)

    def create_prediction(
        self, payload: PredictionRequest, current_user: Optional[User]
    ) -> PredictionResponse:
        center_id = payload.centro_salud_id or (
            current_user.centro_salud_id if current_user else None
        )
        center_name: Optional[str] = None
        effective_altitude = payload.altitud_msnm

        if center_id:
            center = self.center_repo.get_by_id(center_id)
            if not center:
                raise NotFoundError("El centro de salud indicado no se encuentra registrado.")
            center_name = center.nombre
            if effective_altitude == 0 and center.altitud_msnm > 0:
                effective_altitude = center.altitud_msnm

        patient = self._resolve_or_create_patient(payload, current_user)

        biomarkers = {
            "edad_meses": payload.edad_meses,
            "peso_kg": payload.peso_kg,
            "talla_cm": payload.talla_cm,
            "hemoglobina_madre": payload.hemoglobina_madre,
            "z_score_talla_edad": payload.z_score_talla_edad,
            "z_score_peso_edad": payload.z_score_peso_edad,
            "z_score_peso_talla": payload.z_score_peso_talla,
        }
        ml_result = ml_service.predict_anemia_risk(biomarkers)

        diag_haz, diag_waz, diag_whz, resumen_nutricional = (
            ClinicalService.classify_nutritional_status(
                payload.z_score_talla_edad,
                payload.z_score_peso_edad,
                payload.z_score_peso_talla,
            )
        )
        estado_hb_materna = ClinicalService.classify_maternal_hb(payload.hemoglobina_madre)
        ajuste_hb = ClinicalService.calculate_altitude_hb_adjustment(effective_altitude)
        corte_ajustado = round(11.0 + ajuste_hb, 2)

        action_plan = ClinicalService.build_action_plan(
            edad_meses=payload.edad_meses,
            nivel_riesgo=ml_result["nivel_riesgo"],
            probabilidad_porcentaje=ml_result["probabilidad_porcentaje"],
            hb_madre=payload.hemoglobina_madre,
            haz=payload.z_score_talla_edad,
            waz=payload.z_score_peso_edad,
            whz=payload.z_score_peso_talla,
            altitud_msnm=effective_altitude,
            recibe_suplemento=payload.recibe_suplemento_hierro,
            adherencia=payload.adherencia_suplementacion,
            episodios_infeccion=payload.episodios_infeccion_recientes,
        )

        record_id: Optional[str] = None
        created_at = datetime.now(timezone.utc)

        if payload.guardar_en_historial:
            entity = ScreeningPrediction(
                paciente_id=patient.id,
                usuario_id=current_user.id if current_user else None,
                centro_salud_id=center_id,
                edad_meses=payload.edad_meses,
                peso_kg=payload.peso_kg,
                talla_cm=payload.talla_cm,
                hemoglobina_madre=payload.hemoglobina_madre,
                z_score_talla_edad=payload.z_score_talla_edad,
                z_score_peso_edad=payload.z_score_peso_edad,
                z_score_peso_talla=payload.z_score_peso_talla,
                sexo=payload.sexo,
                altitud_msnm=effective_altitude,
                ajuste_hb_altitud=ajuste_hb,
                lactancia_tipo=payload.lactancia_tipo,
                recibe_suplemento_hierro=payload.recibe_suplemento_hierro,
                adherencia_suplementacion=payload.adherencia_suplementacion,
                episodios_infeccion_recientes=payload.episodios_infeccion_recientes,
                observaciones_clinicas=payload.observaciones_clinicas,
                prediccion_anemia=ml_result["prediccion_anemia"],
                probabilidad_riesgo=ml_result["probabilidad_riesgo"],
                nivel_riesgo=ml_result["nivel_riesgo"],
                diagnostico_texto=ml_result["diagnostico_texto"],
                estado_nutricional=resumen_nutricional,
                factores_impacto=[f.model_dump() for f in ml_result["factores_impacto"]],
                plan_intervencion=action_plan.model_dump(),
                version_modelo=ml_result["version_modelo"],
            )
            saved = self.prediction_repo.create(entity)
            record_id = saved.id
            created_at = saved.created_at

        return PredictionResponse(
            id=record_id,
            paciente_id=patient.id,
            codigo_anonimo=patient.codigo_anonimo,
            centro_salud_id=center_id,
            centro_salud_nombre=center_name,
            prediccion_anemia=ml_result["prediccion_anemia"],
            probabilidad_riesgo=ml_result["probabilidad_riesgo"],
            probabilidad_porcentaje=ml_result["probabilidad_porcentaje"],
            nivel_riesgo=ml_result["nivel_riesgo"],
            diagnostico_texto=ml_result["diagnostico_texto"],
            semaforo_color=ml_result["semaforo_color"],
            estado_nutricional=resumen_nutricional,
            diagnostico_talla_edad=diag_haz,
            diagnostico_peso_edad=diag_waz,
            diagnostico_peso_talla=diag_whz,
            estado_hb_materna=estado_hb_materna,
            altitud_msnm=effective_altitude,
            ajuste_hb_altitud_g_dl=ajuste_hb,
            punto_corte_hb_ajustado_nino=corte_ajustado,
            biomarcadores=ml_result["biomarcadores"],
            factores_impacto=ml_result["factores_impacto"],
            plan_intervencion=action_plan,
            version_modelo=ml_result["version_modelo"],
            created_at=created_at,
        )

    def get_paginated_history(
        self,
        page: int = 1,
        page_size: int = 15,
        nivel_riesgo: Optional[str] = None,
        codigo_anonimo: Optional[str] = None,
        centro_salud_id: Optional[str] = None,
        edad_min: Optional[int] = None,
        edad_max: Optional[int] = None,
    ) -> PaginatedHistoryResponse:
        total, rows = self.prediction_repo.list_paginated(
            page=page,
            page_size=page_size,
            nivel_riesgo=nivel_riesgo,
            codigo_anonimo=codigo_anonimo,
            centro_salud_id=centro_salud_id,
            edad_min=edad_min,
            edad_max=edad_max,
        )
        items = [self._to_history_item(row) for row in rows]
        return PaginatedHistoryResponse(
            total=total,
            page=page,
            page_size=page_size,
            items=items,
        )

    def get_prediction_detail(self, prediction_id: str) -> HistoryItemResponse:
        row = self.prediction_repo.get_by_id(prediction_id)
        if not row:
            raise NotFoundError("Registro de tamizaje no encontrado.")
        return self._to_history_item(row)

    def get_patient_longitudinal_history(
        self, patient_identifier: str
    ) -> LongitudinalPatientResponse:
        patient = self.patient_repo.get_by_id(patient_identifier)
        if not patient:
            patient = self.patient_repo.get_by_anonymous_code(patient_identifier)
        if not patient:
            raise NotFoundError(
                f"No existe historial longitudinal para el paciente '{patient_identifier}'."
            )

        records = self.prediction_repo.list_by_patient_chronological(patient.id)
        points = [
            LongitudinalPoint(
                tamizaje_id=rec.id,
                fecha=rec.created_at,
                edad_meses=rec.edad_meses,
                peso_kg=rec.peso_kg,
                talla_cm=rec.talla_cm,
                hemoglobina_madre=rec.hemoglobina_madre,
                z_score_talla_edad=rec.z_score_talla_edad,
                z_score_peso_edad=rec.z_score_peso_edad,
                z_score_peso_talla=rec.z_score_peso_talla,
                probabilidad_porcentaje=round(rec.probabilidad_riesgo * 100.0, 2),
                nivel_riesgo=rec.nivel_riesgo,
                recibe_suplemento_hierro=rec.recibe_suplemento_hierro,
            )
            for rec in records
        ]

        if len(points) <= 1:
            delta = 0.0
            tendencia = "PRIMER_CONTROL"
        else:
            delta = round(
                points[-1].probabilidad_porcentaje - points[0].probabilidad_porcentaje, 2
            )
            if delta <= -3.0:
                tendencia = "MEJORANDO"
            elif delta >= 3.0:
                tendencia = "EMPEORANDO"
            else:
                tendencia = "ESTABLE"

        return LongitudinalPatientResponse(
            paciente_id=patient.id,
            codigo_anonimo=patient.codigo_anonimo,
            sexo=patient.sexo,
            altitud_residencia_msnm=patient.altitud_residencia_msnm,
            total_controles=len(points),
            variacion_riesgo_puntos=delta,
            tendencia=tendencia,
            controles=points,
        )

    @staticmethod
    def _to_history_item(row: ScreeningPrediction) -> HistoryItemResponse:
        return HistoryItemResponse(
            id=row.id,
            paciente_id=row.paciente_id,
            codigo_anonimo=row.paciente.codigo_anonimo if row.paciente else "PAC-ANON",
            centro_salud_nombre=row.centro_salud.nombre if row.centro_salud else None,
            edad_meses=row.edad_meses,
            sexo=row.sexo,
            peso_kg=row.peso_kg,
            talla_cm=row.talla_cm,
            hemoglobina_madre=row.hemoglobina_madre,
            z_score_talla_edad=row.z_score_talla_edad,
            z_score_peso_edad=row.z_score_peso_edad,
            z_score_peso_talla=row.z_score_peso_talla,
            altitud_msnm=row.altitud_msnm,
            recibe_suplemento_hierro=row.recibe_suplemento_hierro,
            prediccion_anemia=row.prediccion_anemia,
            probabilidad_riesgo=row.probabilidad_riesgo,
            probabilidad_porcentaje=round(row.probabilidad_riesgo * 100.0, 2),
            nivel_riesgo=row.nivel_riesgo,
            diagnostico_texto=row.diagnostico_texto,
            estado_nutricional=row.estado_nutricional,
            factores_impacto=row.factores_impacto or [],
            plan_intervencion=row.plan_intervencion or {},
            created_at=row.created_at,
        )
