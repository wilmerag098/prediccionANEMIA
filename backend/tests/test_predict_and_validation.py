from typing import Dict
from fastapi.testclient import TestClient
import pytest

from app.core.config import get_settings
from app.core.rate_limit import rate_limiter


def _valid_payload() -> dict:
    return {
        "codigo_anonimo": "PAC-TEST1001",
        "edad_meses": 10,
        "peso_kg": 8.0,
        "talla_cm": 69.5,
        "hemoglobina_madre": 10.2,
        "z_score_talla_edad": -1.8,
        "z_score_peso_edad": -1.3,
        "z_score_peso_talla": -0.4,
        "sexo": "F",
        "altitud_msnm": 3350,
        "lactancia_tipo": "COMPLEMENTARIA",
        "recibe_suplemento_hierro": False,
        "adherencia_suplementacion": "NO_APLICA",
        "episodios_infeccion_recientes": False,
    }


def test_predict_endpoint_returns_diagnosis_and_action_plan(
    client: TestClient, auth_headers: Dict[str, str]
) -> None:
    response = client.post("/api/predict", json=_valid_payload(), headers=auth_headers)
    assert response.status_code == 200
    body = response.json()
    assert body["codigo_anonimo"] == "PAC-TEST1001"
    assert "paciente_id" in body and len(body["paciente_id"]) == 36
    assert 0.0 <= body["probabilidad_riesgo"] <= 1.0
    assert body["nivel_riesgo"] in ("BAJO", "MODERADO", "ALTO", "MUY_ALTO")
    assert body["ajuste_hb_altitud_g_dl"] > 2.0
    assert len(body["factores_impacto"]) == 7
    assert len(body["plan_intervencion"]["acciones_inmediatas"]) >= 2


@pytest.mark.parametrize(
    "invalid_override,expected_field",
    [
        ({"peso_kg": -4.5}, "peso_kg"),
        ({"edad_meses": 0}, "edad_meses"),
        ({"edad_meses": 95}, "edad_meses"),
        ({"hemoglobina_madre": 28.0}, "hemoglobina_madre"),
        ({"z_score_talla_edad": -9.5}, "z_score_talla_edad"),
        ({"codigo_anonimo": "Juan Carlos Perez"}, "codigo_anonimo"),
        ({"peso_kg": 34.0, "talla_cm": 47.0}, ""),
    ],
)
def test_predict_rejects_invalid_biomarkers_with_400_bad_request(
    client: TestClient,
    auth_headers: Dict[str, str],
    invalid_override: dict,
    expected_field: str,
) -> None:
    payload = {**_valid_payload(), **invalid_override}
    response = client.post("/api/predict", json=payload, headers=auth_headers)
    assert response.status_code == 400
    body = response.json()
    assert body["error"] == "BAD_REQUEST"
    assert "Traceback" not in response.text
    if expected_field:
        fields = [item["field"] for item in body["details"]]
        assert any(expected_field in f for f in fields)


def test_predict_rate_limiting_blocks_abuse(
    client: TestClient, auth_headers: Dict[str, str], monkeypatch: pytest.MonkeyPatch
) -> None:
    settings = get_settings()
    monkeypatch.setattr(settings, "RATE_LIMIT_PREDICT_PER_MINUTE", 3)
    rate_limiter.reset()

    for _ in range(3):
        ok_resp = client.post("/api/predict", json=_valid_payload(), headers=auth_headers)
        assert ok_resp.status_code == 200

    blocked = client.post("/api/predict", json=_valid_payload(), headers=auth_headers)
    assert blocked.status_code == 429
    assert blocked.json()["error"] == "RATE_LIMIT_EXCEEDED"
    assert "Retry-After" in blocked.headers
