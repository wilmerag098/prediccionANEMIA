from app.services.clinical_service import ClinicalService
from app.services.ml_service import FEATURE_COLUMNS, ml_service


def test_xgboost_model_loads_and_exposes_7_biomarkers() -> None:
    info = ml_service.get_model_info()
    assert info["model_type"] == "XGBClassifier"
    assert info["feature_names"] == FEATURE_COLUMNS
    assert len(info["feature_names"]) == 7
    assert info["n_estimators"] == 200


def test_xgboost_distinguishes_high_vs_low_risk_profiles() -> None:
    high_risk = ml_service.predict_anemia_risk(
        {
            "edad_meses": 9,
            "peso_kg": 7.4,
            "talla_cm": 67.5,
            "hemoglobina_madre": 9.5,
            "z_score_talla_edad": -2.4,
            "z_score_peso_edad": -1.9,
            "z_score_peso_talla": -0.7,
        }
    )
    low_risk = ml_service.predict_anemia_risk(
        {
            "edad_meses": 44,
            "peso_kg": 16.4,
            "talla_cm": 101.5,
            "hemoglobina_madre": 14.1,
            "z_score_talla_edad": 0.3,
            "z_score_peso_edad": 0.2,
            "z_score_peso_talla": 0.1,
        }
    )

    assert 0.0 <= high_risk["probabilidad_riesgo"] <= 1.0
    assert 0.0 <= low_risk["probabilidad_riesgo"] <= 1.0
    assert high_risk["probabilidad_riesgo"] > low_risk["probabilidad_riesgo"]
    assert high_risk["prediccion_anemia"] is True
    assert low_risk["prediccion_anemia"] is False
    assert len(high_risk["factores_impacto"]) == 7


def test_altitude_hemoglobin_adjustment_formula() -> None:
    assert ClinicalService.calculate_altitude_hb_adjustment(220) == 0.0
    adj_cusco = ClinicalService.calculate_altitude_hb_adjustment(3400)
    adj_puno = ClinicalService.calculate_altitude_hb_adjustment(3825)
    assert 2.2 <= adj_cusco <= 2.7
    assert adj_puno > adj_cusco


def test_who_zscore_estimation_bounds() -> None:
    est = ClinicalService.estimate_who_zscores(
        edad_meses=12, sexo="F", peso_kg=9.0, talla_cm=74.0
    )
    assert -1.5 <= est.z_score_talla_edad <= 1.5
    assert -1.5 <= est.z_score_peso_edad <= 1.5
    assert -1.5 <= est.z_score_peso_talla <= 1.5
