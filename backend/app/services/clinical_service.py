import math
from typing import Dict, List, Tuple

from app.schemas.prediction import ClinicalActionPlan, ZScoreEstimateResponse


class ClinicalService:
    """
    Servicio de lógica clínica pediátrica:
    - Ajuste de hemoglobina por altitud (fórmula OMS / CDC / MINSA).
    - Estimación orientativa de Z-Scores antropométricos OMS (1 a 60 meses).
    - Clasificación nutricional y generación de plan preventivo/correctivo personalizado.
    """

    @staticmethod
    def calculate_altitude_hb_adjustment(altitud_msnm: int) -> float:
        """
        Calcula el ajuste fisiológico de hemoglobina (g/dL) según altitud (msnm)
        empleando la ecuación estándar CDC/OMS adoptada por normativa MINSA (>= 1000 msnm).
        """
        if altitud_msnm < 1000:
            return 0.0
        alt_factor = (altitud_msnm / 1000.0) * 3.3
        adjustment = -0.032 * alt_factor + 0.022 * (alt_factor ** 2)
        return round(max(0.0, adjustment), 2)

    # Tablas ancla OMS (0 a 60 meses): (mes, mediana_talla_M, sd_talla_M, mediana_talla_F, sd_talla_F, mediana_peso_M, sd_peso_M, mediana_peso_F, sd_peso_F)
    _WHO_AGE_ANCHORS = [
        (0, 49.9, 1.9, 49.1, 1.9, 3.3, 0.45, 3.2, 0.42),
        (3, 61.4, 2.1, 59.8, 2.1, 6.4, 0.75, 5.8, 0.70),
        (6, 67.6, 2.2, 65.7, 2.2, 7.9, 0.88, 7.3, 0.85),
        (9, 72.0, 2.3, 70.1, 2.3, 8.9, 0.96, 8.2, 0.95),
        (12, 75.7, 2.4, 74.0, 2.5, 9.6, 1.05, 8.9, 1.05),
        (18, 82.3, 2.7, 80.7, 2.8, 10.9, 1.20, 10.2, 1.20),
        (24, 87.8, 3.1, 86.4, 3.2, 12.2, 1.38, 11.5, 1.38),
        (36, 96.1, 3.7, 95.1, 3.8, 14.3, 1.68, 13.9, 1.72),
        (48, 103.3, 4.2, 102.7, 4.3, 16.3, 2.02, 16.1, 2.12),
        (60, 110.0, 4.6, 109.4, 4.7, 18.3, 2.42, 18.2, 2.55),
    ]

    # Tablas ancla OMS Peso-para-Talla (45 a 125 cm): (talla_cm, med_peso_M, sd_M, med_peso_F, sd_F)
    _WHO_WFH_ANCHORS = [
        (45.0, 2.4, 0.25, 2.5, 0.25),
        (55.0, 4.5, 0.42, 4.5, 0.42),
        (65.0, 7.4, 0.62, 7.2, 0.62),
        (75.0, 9.6, 0.78, 9.3, 0.78),
        (85.0, 11.7, 0.95, 11.4, 0.96),
        (95.0, 13.9, 1.15, 13.7, 1.18),
        (105.0, 16.8, 1.42, 16.6, 1.48),
        (115.0, 20.5, 1.82, 20.4, 1.92),
        (125.0, 24.9, 2.35, 25.0, 2.50),
    ]

    @staticmethod
    def _interp(x: float, xs: list[float], ys: list[float]) -> float:
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        for idx in range(len(xs) - 1):
            if xs[idx] <= x <= xs[idx + 1]:
                ratio = (x - xs[idx]) / (xs[idx + 1] - xs[idx])
                return ys[idx] + ratio * (ys[idx + 1] - ys[idx])
        return ys[-1]

    @staticmethod
    def estimate_who_zscores(
        edad_meses: int, sexo: str, peso_kg: float, talla_cm: float
    ) -> ZScoreEstimateResponse:
        """
        Calcula los 3 puntajes Z antropométricos interpolando tablas de referencia OMS
        (0–60 meses y 45–125 cm) para asistir al personal de salud en tiempo real.
        """
        is_male = sexo.upper() == "M"
        ages = [float(r[0]) for r in ClinicalService._WHO_AGE_ANCHORS]

        med_h_list = [r[1] if is_male else r[3] for r in ClinicalService._WHO_AGE_ANCHORS]
        sd_h_list = [r[2] if is_male else r[4] for r in ClinicalService._WHO_AGE_ANCHORS]
        med_w_list = [r[5] if is_male else r[7] for r in ClinicalService._WHO_AGE_ANCHORS]
        sd_w_list = [r[6] if is_male else r[8] for r in ClinicalService._WHO_AGE_ANCHORS]

        heights = [r[0] for r in ClinicalService._WHO_WFH_ANCHORS]
        med_wfh_list = [r[1] if is_male else r[3] for r in ClinicalService._WHO_WFH_ANCHORS]
        sd_wfh_list = [r[2] if is_male else r[4] for r in ClinicalService._WHO_WFH_ANCHORS]

        median_h = ClinicalService._interp(float(edad_meses), ages, med_h_list)
        sd_h = ClinicalService._interp(float(edad_meses), ages, sd_h_list)
        median_w = ClinicalService._interp(float(edad_meses), ages, med_w_list)
        sd_w = ClinicalService._interp(float(edad_meses), ages, sd_w_list)
        median_wfh = ClinicalService._interp(talla_cm, heights, med_wfh_list)
        sd_wfh = ClinicalService._interp(talla_cm, heights, sd_wfh_list)

        haz = max(-6.0, min(6.0, round((talla_cm - median_h) / sd_h, 2)))
        waz = max(-6.0, min(6.0, round((peso_kg - median_w) / sd_w, 2)))
        whz = max(-6.0, min(6.0, round((peso_kg - median_wfh) / sd_wfh, 2)))

        _, _, _, resumen = ClinicalService.classify_nutritional_status(haz, waz, whz)

        return ZScoreEstimateResponse(
            z_score_talla_edad=haz,
            z_score_peso_edad=waz,
            z_score_peso_talla=whz,
            estado_nutricional=resumen,
            nota_metodologica=(
                "Estimación interpolada sobre patrones de crecimiento infantil OMS (0–60 meses). "
                "Puede ajustar manualmente los valores si cuenta con medición exacta de tarjeta CRED."
            ),
        )

    @staticmethod
    def classify_nutritional_status(
        haz: float, waz: float, whz: float
    ) -> Tuple[str, str, str, str]:
        if haz < -3.0:
            diag_haz = "Desnutrición Crónica Severa (< -3 DE)"
        elif haz < -2.0:
            diag_haz = "Talla Baja / Desnutrición Crónica (< -2 DE)"
        elif haz < -1.0:
            diag_haz = "Riesgo de Talla Baja (-2 a -1 DE)"
        else:
            diag_haz = "Talla Adecuada para la Edad"

        if waz < -3.0:
            diag_waz = "Desnutrición Global Severa (< -3 DE)"
        elif waz < -2.0:
            diag_waz = "Bajo Peso / Desnutrición Global (< -2 DE)"
        elif waz < -1.0:
            diag_waz = "Riesgo de Bajo Peso (-2 a -1 DE)"
        else:
            diag_waz = "Peso Adecuado para la Edad"

        if whz < -3.0:
            diag_whz = "Desnutrición Aguda Severa (< -3 DE)"
        elif whz < -2.0:
            diag_whz = "Desnutrición Aguda Moderada (< -2 DE)"
        elif whz > 2.0:
            diag_whz = "Sobrepeso / Exceso Ponderal (> +2 DE)"
        else:
            diag_whz = "Peso Adecuado para la Talla"

        flags: List[str] = []
        if whz < -2.0:
            flags.append("Desnutrición Aguda")
        if haz < -2.0:
            flags.append("Desnutrición Crónica")
        if waz < -2.0 and not flags:
            flags.append("Bajo Peso Global")
        if whz > 2.0:
            flags.append("Sobrepeso")

        if flags:
            resumen = " + ".join(flags)
        elif haz < -1.0 or waz < -1.0 or whz < -1.0:
            resumen = "Riesgo Nutricional Antropométrico"
        else:
            resumen = "Eutrófico (Estado Nutricional Normal)"

        return diag_haz, diag_waz, diag_whz, resumen

    @staticmethod
    def classify_maternal_hb(hb_madre: float) -> str:
        if hb_madre < 7.0:
            return "Anemia Materna Severa (< 7.0 g/dL)"
        if hb_madre < 10.0:
            return "Anemia Materna Moderada (7.0 – 9.9 g/dL)"
        if hb_madre < 12.0:
            return "Anemia Materna Leve (10.0 – 11.9 g/dL)"
        return "Hemoglobina Materna Normal (>= 12.0 g/dL)"

    @staticmethod
    def build_action_plan(
        edad_meses: int,
        nivel_riesgo: str,
        probabilidad_porcentaje: float,
        hb_madre: float,
        haz: float,
        waz: float,
        whz: float,
        altitud_msnm: int,
        recibe_suplemento: bool,
        adherencia: str,
        episodios_infeccion: bool,
    ) -> ClinicalActionPlan:
        alertas: List[str] = []
        acciones: List[str] = []
        nutricion: List[str] = []

        # Pautas según edad del niño
        if edad_meses < 6:
            suplementacion = (
                "Gotas de Sulfato Ferroso o Complejo Polimaltosado Férrico: "
                "2 mg de hierro elemental/kg/día desde los 4 meses (o desde los 30 días si bajo peso al nacer)."
            )
            alimentos = [
                "Lactancia materna exclusiva a libre demanda (día y noche)",
                "Optimizar ingesta de hierro hemínico en la madre lactante",
            ]
            nutricion.append(
                "Mantener lactancia materna exclusiva hasta cumplir los 6 meses; el hierro de la leche materna tiene ~50% de biodisponibilidad."
            )
        elif edad_meses <= 11:
            suplementacion = (
                "Preventivo: 2 mg Fe/kg/día en gotas o 1 sobre diario de Micronutrientes en polvo. "
                "Si tamizaje Hb confirma anemia: dosis terapéutica 3 mg Fe/kg/día durante 6 meses continuos."
            )
            alimentos = [
                "Sangrecita de pollo cocida en papilla (2 cucharadas diarias - 29.5 mg Fe/100g)",
                "Bazo de res o hígado de pollo aplastado (2 cucharadas diarias)",
                "Puré espeso con menestras tamizadas + gotas de limón o jugo de naranja natural",
            ]
            nutricion.extend(
                [
                    "Incluir obligatoriamente 2 cucharadas diarias de alimento de origen animal rico en hierro hemínico en papillas o comidas trituradas.",
                    "Evitar caldos ralos o sopas aguadas; priorizar segundos espesos de alta densidad nutricional.",
                ]
            )
        elif edad_meses <= 23:
            suplementacion = (
                "Jarabe de Sulfato Ferroso / Polimaltosado o Micronutrientes (1 sobre/día por 12 meses). "
                "En riesgo alto con confirmación de Hb baja: tratamiento con 3 mg Fe/kg/día."
            )
            alimentos = [
                "Sangrecita salteada o en torrejas (3 a 4 cucharadas)",
                "Hígado de pollo/res, bofe o pescado de carne oscura (bonito, jurel, caballa)",
                "Lentejas o frijoles acompañados de mandarina, naranja, papaya o camu camu",
            ]
            nutricion.extend(
                [
                    "Ofrecer 3 comidas principales + 2 refrigerios saludables de la olla familiar picados.",
                    "Asegurar mínimo 2 cucharadas colmadas de alimentos animales ricos en hierro todos los días.",
                ]
            )
        else:
            suplementacion = (
                "Suplementación preventiva semestral con Micronutrientes o Jarabe de Hierro (2 mg Fe/kg/día) "
                "y desparasitación profiláctica cada 6 meses desde los 24 meses."
            )
            alimentos = [
                "Sangrecita (chaufa de sangrecita, mousse de sangrecita con cacao)",
                "Bazo, hígado de res/pollo y pescado oscuro 3 a 4 veces por semana",
                "Menestras combinadas con cereales y frutas cítricas ricas en vitamina C",
            ]
            nutricion.extend(
                [
                    "Brindar 5 cucharadas de alimentos de origen animal ricos en hierro diariamente.",
                    "Evitar infusiones (té, manzanilla, hierbaluisa), café o gaseosas junto con las comidas porque bloquean hasta el 60% de la absorción de hierro.",
                ]
            )

        # Acciones según nivel de riesgo predicho por XGBoost
        if nivel_riesgo == "MUY_ALTO":
            prioridad = "PRIORIDAD I — INTERVENCIÓN CLÍNICA INMEDIATA"
            frecuencia_dias = 15
            resumen = (
                f"Probabilidad estimada muy elevada ({probabilidad_porcentaje:.1f}%). "
                "Se requiere dosaje inmediato de hemoglobina capilar/venosa e inicio protocolizado de abordaje integral."
            )
            acciones.extend(
                [
                    "Realizar dosaje inmediato de hemoglobina (ajustada por altitud) y evaluación médica pediátrica hoy mismo.",
                    "Iniciar o ajustar esquema terapéutico/preventivo de hierro verificando tolerancia digestiva.",
                    "Programar visita domiciliaria de seguimiento de adherencia dentro de los próximos 7 a 15 días.",
                ]
            )
        elif nivel_riesgo == "ALTO":
            prioridad = "PRIORIDAD II — TAMIZAJE Y ACCIÓN CORRECTIVA TEMPRANA"
            frecuencia_dias = 21
            resumen = (
                f"Probabilidad de riesgo alta ({probabilidad_porcentaje:.1f}%). "
                "Alta vulnerabilidad ferropénica detectada por el modelo XGBoost."
            )
            acciones.extend(
                [
                    "Solicitar control de hemoglobina capilar en consultorio CRED en un plazo no mayor a 7 días.",
                    "Reforzar suplementación diaria de hierro y sesión demostrativa de preparación de alimentos ricos en hierro hemínico.",
                    "Agendar control antropométrico y verificación de consumo de sobres/gotas en 21 días.",
                ]
            )
        elif nivel_riesgo == "MODERADO":
            prioridad = "PRIORIDAD III — VIGILANCIA PREVENTIVA REFORZADA"
            frecuencia_dias = 30
            resumen = (
                f"Riesgo moderado ({probabilidad_porcentaje:.1f}%). "
                "Oportunidad ideal de prevención primaria antes de caída clínica de hemoglobina."
            )
            acciones.extend(
                [
                    "Verificar entrega oportuna de suplemento preventivo de hierro según esquema CRED.",
                    "Programar tamizaje rutinario de hemoglobina en el próximo control mensual (30 días).",
                    "Brindar consejería nutricional personalizada a madre/cuidador.",
                ]
            )
        else:
            prioridad = "PRIORIDAD IV — MANTENIMIENTO PREVENTIVO ESTÁNDAR"
            frecuencia_dias = 60
            resumen = (
                f"Riesgo actual bajo ({probabilidad_porcentaje:.1f}%). "
                "Continuar controles CRED regulares y alimentación rica en hierro."
            )
            acciones.extend(
                [
                    "Mantener controles periódicos de Crecimiento y Desarrollo (CRED) según calendario por edad.",
                    "Sostener alimentación variada rica en hierro hemínico y lactancia según corresponda.",
                ]
            )

        # Alertas clínicas contextuales
        if hb_madre < 12.0:
            alertas.append(
                f"Hemoglobina materna baja ({hb_madre:.1f} g/dL): evaluar y suplementar también al binomio madre-niño."
            )
        if haz < -2.0 or waz < -2.0 or whz < -2.0:
            alertas.append(
                "Déficit antropométrico detectado (< -2 DE): derivar a consulta de Nutrición Pediátrica para recuperación."
            )
        if not recibe_suplemento or adherencia == "BAJA":
            alertas.append(
                "Brecha de suplementación: el niño no recibe hierro o presenta baja adherencia; activar consejería de adherencia."
            )
        if episodios_infeccion:
            alertas.append(
                "Infección aguda reciente (EDA/IRA): vigilar hidratación, zinc y reprogramar/ajustar hierro oral tras resolución aguda si hay intolerancia gástrica."
            )
        if altitud_msnm >= 1000:
            ajuste = ClinicalService.calculate_altitude_hb_adjustment(altitud_msnm)
            alertas.append(
                f"Residencia en altitud ({altitud_msnm} msnm): aplicar corrección fisiológica de +{ajuste:.2f} g/dL al punto de corte de Hb (corte niño: {11.0 + ajuste:.2f} g/dL)."
            )

        return ClinicalActionPlan(
            prioridad_clinica=prioridad,
            resumen_ejecutivo=resumen,
            suplementacion_recomendada=suplementacion,
            acciones_inmediatas=acciones,
            recomendaciones_nutricionales=nutricion,
            alimentos_clave_hierro=alimentos,
            frecuencia_seguimiento_dias=frecuencia_dias,
            alertas_clinicas=alertas,
        )
