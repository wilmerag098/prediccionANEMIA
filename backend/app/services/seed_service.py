from datetime import datetime, timedelta, timezone
import logging

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.health_center import HealthCenter
from app.models.user import User
from app.repositories.health_center_repository import HealthCenterRepository
from app.repositories.prediction_repository import PredictionRepository
from app.repositories.user_repository import UserRepository
from app.schemas.prediction import PredictionRequest
from app.services.prediction_service import PredictionService

logger = logging.getLogger(__name__)


def seed_initial_data(db: Session) -> None:
    """
    Puebla de forma idempotente centros de salud reales, cuentas demostrativas y
    controles clínicos longitudinales evaluados con el modelo real modelo_xgboost_anemia.pkl.
    """
    center_repo = HealthCenterRepository(db)
    user_repo = UserRepository(db)
    pred_repo = PredictionRepository(db)

    centers_seed = [
        {
            "codigo_renipress": "00008412",
            "nombre": "C.S. San Juan de Lurigancho",
            "red_salud": "DIRIS Lima Centro",
            "departamento": "Lima",
            "provincia": "Lima",
            "distrito": "San Juan de Lurigancho",
            "altitud_msnm": 220,
            "categoria": "I-4",
        },
        {
            "codigo_renipress": "00003198",
            "nombre": "C.S. Santa Adriana - Juliaca",
            "red_salud": "Red de Salud San Román",
            "departamento": "Puno",
            "provincia": "San Román",
            "distrito": "Juliaca",
            "altitud_msnm": 3825,
            "categoria": "I-4",
        },
        {
            "codigo_renipress": "00004105",
            "nombre": "C.S. Belén",
            "red_salud": "Red de Salud Huamanga",
            "departamento": "Ayacucho",
            "provincia": "Huamanga",
            "distrito": "Ayacucho",
            "altitud_msnm": 2761,
            "categoria": "I-3",
        },
        {
            "codigo_renipress": "00002290",
            "nombre": "C.S. San Jerónimo",
            "red_salud": "Red Cusco Sur",
            "departamento": "Cusco",
            "provincia": "Cusco",
            "distrito": "San Jerónimo",
            "altitud_msnm": 3245,
            "categoria": "I-4",
        },
        {
            "codigo_renipress": "00001874",
            "nombre": "C.S. Bellavista Perú-Corea",
            "red_salud": "DIRESA Callao",
            "departamento": "Callao",
            "provincia": "Callao",
            "distrito": "Bellavista",
            "altitud_msnm": 34,
            "categoria": "I-4",
        },
    ]

    created_centers: list[HealthCenter] = []
    for c_data in centers_seed:
        existing = center_repo.get_by_code(c_data["codigo_renipress"])
        if not existing:
            existing = center_repo.create(HealthCenter(**c_data))
        created_centers.append(existing)

    # Usuarios demostrativos para pruebas inmediatas
    staff_user = user_repo.get_by_email("medico@salud-infantil.gob.pe")
    if not staff_user:
        staff_user = user_repo.create(
            User(
                email="medico@salud-infantil.gob.pe",
                username="medico",
                nombre_completo="Dra. Elena Vargas",
                password_hash=hash_password("Salud2026!Secure"),
                rol="personal_salud",
                especialidad="Pediatría y Control CRED",
                colegiatura_hash="COL-DEMO8841A2",
                centro_salud_id=created_centers[0].id,
                activo=True,
            )
        )
    elif not staff_user.username:
        staff_user.username = "medico"
        staff_user.nombre_completo = staff_user.nombre_completo or "Dra. Elena Vargas"
        db.commit()

    admin_user = user_repo.get_by_email("admin@salud-infantil.gob.pe")
    if not admin_user:
        user_repo.create(
            User(
                email="admin@salud-infantil.gob.pe",
                username="admin",
                nombre_completo="Dr. Carlos Mendoza",
                password_hash=hash_password("Admin2026!Secure"),
                rol="admin",
                especialidad="Vigilancia Epidemiológica Infantil",
                colegiatura_hash="COL-ADMIN9920F1",
                centro_salud_id=created_centers[1].id,
                activo=True,
            )
        )
    elif not admin_user.username:
        admin_user.username = "admin"
        admin_user.nombre_completo = admin_user.nombre_completo or "Dr. Carlos Mendoza"
        db.commit()

    if pred_repo.count_all() > 0:
        return

    pred_service = PredictionService(db)
    now = datetime.now(timezone.utc)

    # Casos longitudinales anonimizados realistas (incluyendo seguimiento multi-control por paciente)
    demo_screenings = [
        # Paciente longitudinal 1 (Puno - mejora progresiva tras suplementación)
        (
            90,
            PredictionRequest(
                codigo_anonimo="PAC-PUNO0101",
                edad_meses=8,
                peso_kg=7.1,
                talla_cm=66.2,
                hemoglobina_madre=9.8,
                z_score_talla_edad=-2.2,
                z_score_peso_edad=-1.8,
                z_score_peso_talla=-0.7,
                sexo="F",
                centro_salud_id=created_centers[1].id,
                altitud_msnm=3825,
                lactancia_tipo="COMPLEMENTARIA",
                recibe_suplemento_hierro=False,
                adherencia_suplementacion="NO_APLICA",
                episodios_infeccion_recientes=True,
                observaciones_clinicas="Primer tamizaje en altitud; madre con antecedente ferropénico.",
            ),
        ),
        (
            45,
            PredictionRequest(
                codigo_anonimo="PAC-PUNO0101",
                edad_meses=10,
                peso_kg=8.1,
                talla_cm=69.5,
                hemoglobina_madre=11.4,
                z_score_talla_edad=-1.7,
                z_score_peso_edad=-1.2,
                z_score_peso_talla=-0.3,
                sexo="F",
                centro_salud_id=created_centers[1].id,
                altitud_msnm=3825,
                lactancia_tipo="COMPLEMENTARIA",
                recibe_suplemento_hierro=True,
                adherencia_suplementacion="ALTA",
                episodios_infeccion_recientes=False,
                observaciones_clinicas="Segundo control tras inicio de sangrecita diaria y gotas de hierro.",
            ),
        ),
        (
            5,
            PredictionRequest(
                codigo_anonimo="PAC-PUNO0101",
                edad_meses=11,
                peso_kg=8.8,
                talla_cm=71.8,
                hemoglobina_madre=12.6,
                z_score_talla_edad=-1.2,
                z_score_peso_edad=-0.6,
                z_score_peso_talla=0.1,
                sexo="F",
                centro_salud_id=created_centers[1].id,
                altitud_msnm=3825,
                lactancia_tipo="COMPLEMENTARIA",
                recibe_suplemento_hierro=True,
                adherencia_suplementacion="ALTA",
                episodios_infeccion_recientes=False,
                observaciones_clinicas="Tercer control longitudinal con franca recuperación antropométrica.",
            ),
        ),
        # Paciente longitudinal 2 (Lima)
        (
            60,
            PredictionRequest(
                codigo_anonimo="PAC-LIMA0204",
                edad_meses=14,
                peso_kg=8.9,
                talla_cm=74.0,
                hemoglobina_madre=10.5,
                z_score_talla_edad=-1.9,
                z_score_peso_edad=-1.4,
                z_score_peso_talla=-0.5,
                sexo="M",
                centro_salud_id=created_centers[0].id,
                altitud_msnm=220,
                lactancia_tipo="COMPLEMENTARIA",
                recibe_suplemento_hierro=True,
                adherencia_suplementacion="BAJA",
                episodios_infeccion_recientes=False,
            ),
        ),
        (
            12,
            PredictionRequest(
                codigo_anonimo="PAC-LIMA0204",
                edad_meses=16,
                peso_kg=10.2,
                talla_cm=78.4,
                hemoglobina_madre=12.4,
                z_score_talla_edad=-1.1,
                z_score_peso_edad=-0.5,
                z_score_peso_talla=0.2,
                sexo="M",
                centro_salud_id=created_centers[0].id,
                altitud_msnm=220,
                lactancia_tipo="COMPLEMENTARIA",
                recibe_suplemento_hierro=True,
                adherencia_suplementacion="ALTA",
                episodios_infeccion_recientes=False,
            ),
        ),
        # Otros pacientes representativos por grupos etarios y regiones
        (
            25,
            PredictionRequest(
                codigo_anonimo="PAC-AYAC0311",
                edad_meses=7,
                peso_kg=6.9,
                talla_cm=65.0,
                hemoglobina_madre=9.4,
                z_score_talla_edad=-2.5,
                z_score_peso_edad=-2.1,
                z_score_peso_talla=-0.9,
                sexo="M",
                centro_salud_id=created_centers[2].id,
                altitud_msnm=2761,
                lactancia_tipo="MIXTA",
                recibe_suplemento_hierro=False,
                adherencia_suplementacion="NO_APLICA",
                episodios_infeccion_recientes=True,
            ),
        ),
        (
            18,
            PredictionRequest(
                codigo_anonimo="PAC-CUSC0419",
                edad_meses=19,
                peso_kg=10.4,
                talla_cm=79.5,
                hemoglobina_madre=11.1,
                z_score_talla_edad=-1.6,
                z_score_peso_edad=-0.9,
                z_score_peso_talla=-0.2,
                sexo="F",
                centro_salud_id=created_centers[3].id,
                altitud_msnm=3245,
                lactancia_tipo="COMPLEMENTARIA",
                recibe_suplemento_hierro=True,
                adherencia_suplementacion="MEDIA",
                episodios_infeccion_recientes=False,
            ),
        ),
        (
            10,
            PredictionRequest(
                codigo_anonimo="PAC-CALL0522",
                edad_meses=32,
                peso_kg=14.2,
                talla_cm=93.8,
                hemoglobina_madre=13.6,
                z_score_talla_edad=0.2,
                z_score_peso_edad=0.3,
                z_score_peso_talla=0.2,
                sexo="F",
                centro_salud_id=created_centers[4].id,
                altitud_msnm=34,
                lactancia_tipo="DESTETADO",
                recibe_suplemento_hierro=True,
                adherencia_suplementacion="ALTA",
                episodios_infeccion_recientes=False,
            ),
        ),
        (
            7,
            PredictionRequest(
                codigo_anonimo="PAC-LIMA0630",
                edad_meses=45,
                peso_kg=16.5,
                talla_cm=102.0,
                hemoglobina_madre=13.9,
                z_score_talla_edad=0.4,
                z_score_peso_edad=0.3,
                z_score_peso_talla=0.1,
                sexo="M",
                centro_salud_id=created_centers[0].id,
                altitud_msnm=220,
                lactancia_tipo="DESTETADO",
                recibe_suplemento_hierro=False,
                adherencia_suplementacion="NO_APLICA",
                episodios_infeccion_recientes=False,
            ),
        ),
        (
            2,
            PredictionRequest(
                codigo_anonimo="PAC-CUSC0744",
                edad_meses=26,
                peso_kg=11.1,
                talla_cm=84.2,
                hemoglobina_madre=10.8,
                z_score_talla_edad=-2.1,
                z_score_peso_edad=-1.5,
                z_score_peso_talla=-0.4,
                sexo="M",
                centro_salud_id=created_centers[3].id,
                altitud_msnm=3245,
                lactancia_tipo="DESTETADO",
                recibe_suplemento_hierro=False,
                adherencia_suplementacion="BAJA",
                episodios_infeccion_recientes=False,
            ),
        ),
    ]

    for days_ago, req in demo_screenings:
        resp = pred_service.create_prediction(req, staff_user)
        if resp.id:
            entity = pred_repo.get_by_id(resp.id)
            if entity:
                entity.created_at = now - timedelta(days=days_ago)
                db.commit()

    logger.info("Datos clínicos demostrativos inicializados con éxito.")
