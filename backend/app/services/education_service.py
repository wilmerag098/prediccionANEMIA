from typing import List

from app.schemas.education import (
    AgeNutritionStage,
    AltitudeAdjustmentResponse,
    EducationModuleResponse,
    IronFoodItem,
)
from app.services.clinical_service import ClinicalService


AGE_STAGES: List[AgeNutritionStage] = [
    AgeNutritionStage(
        id="6-8m",
        rango_etiqueta="6 a 8 meses (Inicio de Alimentación Complementaria)",
        edad_min_meses=6,
        edad_max_meses=8,
        consistencia_alimentos="Papillas, purés o mazamorras espesas (nunca caldos ni sopas aguadas)",
        cantidad_por_comida="3 a 5 cucharadas (medio plato mediano), incluyendo 2 cucharadas de alimento animal rico en hierro",
        frecuencia_diaria="2 a 3 comidas al día + Lactancia Materna frecuente",
        hierro_diario_requerido_mg=11.0,
        esquema_suplementacion_preventiva=(
            "Gotas de Sulfato Ferroso o Complejo Polimaltosado (2 mg Fe/kg/día) o 1 sobre diario de Micronutrientes."
        ),
        esquema_tratamiento_terapeutico=(
            "3 mg de hierro elemental/kg/día durante 6 meses continuos con controles de Hb al mes, 3 meses y 6 meses."
        ),
        pautas_clave=[
            "Las reservas hepáticas de hierro del nacimiento se agotan a los 6 meses: el inicio diario de sangrecita, bazo o hígado es indispensable.",
            "Continuar con lactancia materna a libre demanda antes o después de las papillas.",
            "Introducir alimentos nuevos progresivamente cuidando la higiene de manos y agua segura.",
        ],
        signos_alarma=[
            "Palidez palmar, conjuntival o de mucosas",
            "Poca ganancia de peso o desinterés por el entorno / somnolencia excesiva",
            "Rechazo persistente del alimento o infecciones diarreicas repetidas",
        ],
    ),
    AgeNutritionStage(
        id="9-11m",
        rango_etiqueta="9 a 11 meses (Alimentos Picados y Mayor Densidad)",
        edad_min_meses=9,
        edad_max_meses=11,
        consistencia_alimentos="Alimentos finamente picados, desmenuzados o triturados que el bebé pueda tomar con pinza digital",
        cantidad_por_comida="5 a 7 cucharadas (tres cuartos de plato mediano), con mínimo 2 cucharadas de hierro hemínico",
        frecuencia_diaria="3 comidas principales + 1 refrigerio nutritivo + Lactancia Materna",
        hierro_diario_requerido_mg=11.0,
        esquema_suplementacion_preventiva=(
            "1 sobre diario de Micronutrientes en polvo mezclado en las 2 primeras cucharadas de comida tibia, o hierro en gotas."
        ),
        esquema_tratamiento_terapeutico=(
            "3 mg Fe/kg/día en gotas o jarabe por 6 meses + consejería de adherencia quincenal."
        ),
        pautas_clave=[
            "Mezclar el sobre de micronutrientes únicamente con 2 cucharadas de comida espesa tibia (no caliente ni líquida) para asegurar consumo total.",
            "Combinar menestras tamizadas con frutas cítricas naturales (naranja, mandarina, limón, papaya).",
            "No ofrecer leche entera de vaca antes de los 12 meses (puede causar microsangrado intestinal y bloquear hierro).",
        ],
        signos_alarma=[
            "Estancamiento en la curva de talla o peso en dos controles CRED consecutivos",
            "Irritabilidad marcada, hipotonía o retraso en hitos motores (gateo/bipedestación)",
        ],
    ),
    AgeNutritionStage(
        id="12-23m",
        rango_etiqueta="12 a 23 meses (Incorporación a la Olla Familiar)",
        edad_min_meses=12,
        edad_max_meses=23,
        consistencia_alimentos="Segundos consistentes de la olla familiar cortados en trozos pequeños",
        cantidad_por_comida="7 a 10 cucharadas (1 plato mediano completo), incluyendo 2 a 3 cucharadas de sangrecita/hígado/pescado",
        frecuencia_diaria="3 comidas principales + 2 refrigerios saludables + Lactancia Materna continuada",
        hierro_diario_requerido_mg=7.0,
        esquema_suplementacion_preventiva=(
            "Completar esquema de 360 sobres de Micronutrientes o Jarabe de Sulfato Ferroso preventivo."
        ),
        esquema_tratamiento_terapeutico=(
            "Jarabe de Sulfato Ferroso o Polimaltosado a 3 mg Fe/kg/día por 6 meses + control periódico de Hb."
        ),
        pautas_clave=[
            "El niño debe comer de su propio plato para verificar exactamente cuántas cucharadas consumió.",
            "Separar el consumo de lácteos al menos 1 a 2 horas respecto al suplemento de hierro.",
            "Promover lavado de manos y consumo de agua hervida o clorada para prevenir parasitosis.",
        ],
        signos_alarma=[
            "Pica (deseo de comer tierra, hielo o papel), signo clásico de ferropenia",
            "Infecciones respiratorias o digestivas recurrentes",
            "Cansancio rápido durante el juego activo",
        ],
    ),
    AgeNutritionStage(
        id="24-35m",
        rango_etiqueta="24 a 35 meses (Preescolar Temprano y Desparasitación)",
        edad_min_meses=24,
        edad_max_meses=35,
        consistencia_alimentos="Comida sólida variada de la familia",
        cantidad_por_comida="1 plato mediano colmado, garantizando 3 a 4 cucharadas de fuente animal rica en hierro",
        frecuencia_diaria="3 comidas principales + 2 refrigerios saludables con fruta fresca",
        hierro_diario_requerido_mg=7.0,
        esquema_suplementacion_preventiva=(
            "Suplementación preventiva semestral + Desparasitación profiláctica (Albendazol/Mebendazol) cada 6 meses."
        ),
        esquema_tratamiento_terapeutico=(
            "3 mg Fe/kg/día (máximo 40–60 mg Fe elemental/día según guía médica) por 6 meses."
        ),
        pautas_clave=[
            "Iniciar desparasitación semestral: los geohelmintos causan pérdida crónica de sangre y hierro.",
            "Presentaciones creativas de alta aceptación: panqueques de avena con sangrecita, chaufa de sangrecita, hamburguesitas de hígado/lentejas.",
            "Evitar golosinas ultraprocesadas y bebidas azucaradas que desplazan alimentos ricos en micronutrientes.",
        ],
        signos_alarma=[
            "Queilitis angular (boqueras) o uñas quebradizas",
            "Déficit de atención e hipoactividad",
        ],
    ),
    AgeNutritionStage(
        id="36-59m",
        rango_etiqueta="36 a 59 meses (Etapa Preescolar y Desarrollo Cognitivo)",
        edad_min_meses=36,
        edad_max_meses=59,
        consistencia_alimentos="Alimentación familiar completa y loncheras ricas en hierro",
        cantidad_por_comida="1 plato regular completo con 5 cucharadas de alimentos animales ricos en hierro al día",
        frecuencia_diaria="3 comidas principales + lonchera preescolar rica en hierro y vitamina C",
        hierro_diario_requerido_mg=10.0,
        esquema_suplementacion_preventiva=(
            "Ciclos preventivos de hierro/micronutrientes de 3 meses cada año + desparasitación cada 6 meses."
        ),
        esquema_tratamiento_terapeutico=(
            "Jarabe de hierro terapéutico 3 mg Fe/kg/día por 6 meses y evaluación etiológica."
        ),
        pautas_clave=[
            "Diseñar loncheras preescolares reales: pan con sangrecita o tortilla de espinaca con hígado + mandarina y agua pura.",
            "Cero té, infusiones o café en el desayuno o almuerzo infantil.",
            "Control anual obligatorio de hemoglobina y antropometría CRED.",
        ],
        signos_alarma=[
            "Somnolencia en aula inicial o bajo rendimiento psicomotor",
            "Palidez persistente en lecho ungueal y conjuntivas",
        ],
    ),
]


IRON_RICH_FOODS: List[IronFoodItem] = [
    IronFoodItem(
        id="sangrecita",
        nombre="Sangrecita de pollo cocida",
        categoria="HIERRO_HEMINICO",
        hierro_mg_por_100g=29.5,
        porcion_sugerida="2 a 5 cucharadas (30–50 g)",
        edad_minima_meses=6,
        biodisponibilidad="MUY_ALTA",
        preparacion_recomendada="Puré tibio, saltadito suave, mousse dulce con cacao/canela o torrejas.",
    ),
    IronFoodItem(
        id="bazo",
        nombre="Bazo de res cocido",
        categoria="HIERRO_HEMINICO",
        hierro_mg_por_100g=28.7,
        porcion_sugerida="2 a 4 cucharadas (30–45 g)",
        edad_minima_meses=6,
        biodisponibilidad="MUY_ALTA",
        preparacion_recomendada="Cocido y tamizado sobre papilla de zapallo/papa o en guiso suave.",
    ),
    IronFoodItem(
        id="higado-pollo",
        nombre="Hígado de pollo",
        categoria="HIERRO_HEMINICO",
        hierro_mg_por_100g=8.5,
        porcion_sugerida="1 a 2 unidades pequeñas (35–50 g)",
        edad_minima_meses=6,
        biodisponibilidad="MUY_ALTA",
        preparacion_recomendada="Aplastado en puré con gotas de aceite vegetal o picado al vapor.",
    ),
    IronFoodItem(
        id="bofe",
        nombre="Bofe (pulmón de res)",
        categoria="HIERRO_HEMINICO",
        hierro_mg_por_100g=6.5,
        porcion_sugerida="3 a 4 cucharadas picadas (45 g)",
        edad_minima_meses=9,
        biodisponibilidad="ALTA",
        preparacion_recomendada="Chanfainita infantil suave sin picante con papa amarilla y hierbabuena.",
    ),
    IronFoodItem(
        id="higado-res",
        nombre="Hígado de res",
        categoria="HIERRO_HEMINICO",
        hierro_mg_por_100g=5.4,
        porcion_sugerida="3 cucharadas picadas (45 g)",
        edad_minima_meses=7,
        biodisponibilidad="ALTA",
        preparacion_recomendada="Guisado tierno o rallado fino sobre segundo espeso.",
    ),
    IronFoodItem(
        id="pescado-oscuro",
        nombre="Pescado de carne oscura (Bonito / Jurel / Caballa)",
        categoria="HIERRO_HEMINICO",
        hierro_mg_por_100g=3.5,
        porcion_sugerida="3 a 5 cucharadas sin espinas (50 g)",
        edad_minima_meses=7,
        biodisponibilidad="ALTA",
        preparacion_recomendada="Sudado suave sin espinas; aporta además DHA esencial para neurodesarrollo.",
    ),
    IronFoodItem(
        id="carne-res",
        nombre="Carne magra de res / corazón",
        categoria="HIERRO_HEMINICO",
        hierro_mg_por_100g=3.4,
        porcion_sugerida="3 a 4 cucharadas molidas o picadas (45 g)",
        edad_minima_meses=6,
        biodisponibilidad="ALTA",
        preparacion_recomendada="Molida en guiso de verduras o albóndigas suaves al vapor.",
    ),
    IronFoodItem(
        id="lentejas",
        nombre="Lentejas cocidas",
        categoria="HIERRO_NO_HEMINICO",
        hierro_mg_por_100g=3.3,
        porcion_sugerida="4 a 6 cucharadas (60 g)",
        edad_minima_meses=7,
        biodisponibilidad="MEDIA",
        preparacion_recomendada="Remojadas 12h, sin cáscara en menores de 1 año y acompañadas de limonada/naranja.",
    ),
    IronFoodItem(
        id="frijol-quinua",
        nombre="Quinua y frijoles cocidos",
        categoria="HIERRO_NO_HEMINICO",
        hierro_mg_por_100g=2.8,
        porcion_sugerida="4 a 6 cucharadas (60 g)",
        edad_minima_meses=6,
        biodisponibilidad="MEDIA",
        preparacion_recomendada="Guiso espeso de quinua con hígado picado + fruta cítrica de postre.",
    ),
    IronFoodItem(
        id="espinaca-acelga",
        nombre="Espinaca o acelga cocida al vapor",
        categoria="HIERRO_NO_HEMINICO",
        hierro_mg_por_100g=2.7,
        porcion_sugerida="2 a 3 cucharadas (35 g)",
        edad_minima_meses=7,
        biodisponibilidad="MEDIA",
        preparacion_recomendada="Tortilla con huevo e hígado + jugo natural rico en vitamina C.",
    ),
    IronFoodItem(
        id="citricos",
        nombre="Camu camu, Naranja, Mandarina y Limón",
        categoria="FACILITADOR_VIT_C",
        hierro_mg_por_100g=0.4,
        porcion_sugerida="1 unidad pequeña o refresco natural sin azúcar añadida",
        edad_minima_meses=6,
        biodisponibilidad="MUY_ALTA",
        preparacion_recomendada="Consumir frescos inmediatamente junto con las comidas para triplicar absorción del hierro vegetal.",
    ),
    IronFoodItem(
        id="papaya-guayaba",
        nombre="Papaya, Fresas lavadas y Mango",
        categoria="FACILITADOR_VIT_C",
        hierro_mg_por_100g=0.3,
        porcion_sugerida="Media taza picada",
        edad_minima_meses=6,
        biodisponibilidad="ALTA",
        preparacion_recomendada="Aportan vitamina C y betacarotenos que favorecen la movilización de hierro hepático.",
    ),
]


class EducationService:
    """Servicio educativo interactivo basado en guías pediátricas OMS/MINSA."""

    @staticmethod
    def get_guide_by_age(edad_meses: int = 12) -> EducationModuleResponse:
        selected = AGE_STAGES[0]
        for stage in AGE_STAGES:
            if stage.edad_min_meses <= edad_meses <= stage.edad_max_meses:
                selected = stage
                break
        if edad_meses < 6:
            selected = AGE_STAGES[0]
        elif edad_meses > 59:
            selected = AGE_STAGES[-1]

        return EducationModuleResponse(
            etapa_seleccionada=selected,
            todas_las_etapas=AGE_STAGES,
            alimentos_ricos_hierro=IRON_RICH_FOODS,
            combinaciones_sinergicas=[
                "Lentejas guisadas + Sangrecita salteada + Refresco natural de naranja/limón",
                "Puré de papa amarilla con hígado de pollo + Papaya picada",
                "Quinua graneada con pescado oscuro desmenuzado + Mandarina fresca",
                "Suplemento de Sulfato Ferroso administrado con agua segura o jugo cítrico entre comidas",
            ],
            inhibidores_absorcion_evitar=[
                "Infusiones (té, manzanilla, anís, hierbaluisa, mates) — sus tanatos reducen hasta 60% la absorción de hierro",
                "Leche de vaca, queso o yogur en el mismo horario que el suplemento de hierro (el calcio compite por el transportador DMT1)",
                "Gaseosas, jugos industrializados y golosinas ultraprocesadas",
                "Caldos ralos sin parte sólida (llenan el estómago del niño con agua sin aportar hierro ni proteínas)",
            ],
            calendario_tamizaje_hb=[
                "6 meses cumplidos: Primer tamizaje universal obligatorio de hemoglobina",
                "12 meses: Control anual de hemoglobina y verificación de esquema completo de hierro",
                "18 y 24 meses: Control semestral en zonas de alta prevalencia o altitud >= 1000 msnm",
                "36, 48 y 59 meses: Tamizaje anual en controles CRED preescolares",
            ],
        )

    @staticmethod
    def calculate_altitude_guide(altitud_msnm: int) -> AltitudeAdjustmentResponse:
        ajuste = ClinicalService.calculate_altitude_hb_adjustment(altitud_msnm)
        corte_nino = round(11.0 + ajuste, 2)
        corte_gestante = round(11.0 + ajuste, 2)
        corte_lactante = round(12.0 + ajuste, 2)

        if altitud_msnm < 1000:
            hipoxia = "Nivel del mar / Baja altitud (< 1000 msnm) — Sin corrección"
            rec = "Se emplea el punto de corte estándar OMS de 11.0 g/dL para niños de 6 a 59 meses."
        elif altitud_msnm < 2500:
            hipoxia = "Altitud Moderada (1000 – 2499 msnm) — Hipoxia leve"
            rec = "Aplicar factor de corrección obligatorio antes de descartar anemia; reforzar hierro hemínico."
        elif altitud_msnm < 3500:
            hipoxia = "Zona Quechua / Alta Altitud (2500 – 3499 msnm) — Hipoxia moderada"
            rec = "Mayor eritropoyesis compensatoria fisiológica: un valor de 11.5 g/dL sin corregir ocultaría anemia real."
        else:
            hipoxia = "Zona Suni / Puna Altoandina (>= 3500 msnm) — Hipoxia marcada"
            rec = "Prioridad epidemiológica máxima: verificar estrictamente hemoglobina ajustada y adherencia domiciliaria."

        return AltitudeAdjustmentResponse(
            altitud_msnm=altitud_msnm,
            ajuste_hb_g_dl=ajuste,
            corte_normal_nino_6_59m_g_dl=corte_nino,
            corte_normal_gestante_g_dl=corte_gestante,
            corte_normal_mujer_lactante_g_dl=corte_lactante,
            clasificacion_hipoxia=hipoxia,
            recomendacion_altitud=rec,
        )
