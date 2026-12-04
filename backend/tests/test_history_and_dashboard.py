from typing import Dict
from fastapi.testclient import TestClient


def test_longitudinal_history_and_dashboard_metrics(
    client: TestClient, auth_headers: Dict[str, str]
) -> None:
    # Control 1: Lactante con alto riesgo
    control_1 = {
        "codigo_anonimo": "PAC-LONG9001",
        "edad_meses": 8,
        "peso_kg": 7.1,
        "talla_cm": 66.0,
        "hemoglobina_madre": 9.4,
        "z_score_talla_edad": -2.3,
        "z_score_peso_edad": -1.8,
        "z_score_peso_talla": -0.7,
        "sexo": "F",
        "altitud_msnm": 3350,
        "recibe_suplemento_hierro": False,
    }
    r1 = client.post("/api/predict", json=control_1, headers=auth_headers)
    assert r1.status_code == 200
    patient_uuid = r1.json()["paciente_id"]

    # Control 2 vía /api/history: mismo paciente meses después con suplementación y mejora
    control_2 = {
        "paciente_id": patient_uuid,
        "edad_meses": 38,
        "peso_kg": 15.6,
        "talla_cm": 98.5,
        "hemoglobina_madre": 13.8,
        "z_score_talla_edad": 0.2,
        "z_score_peso_edad": 0.2,
        "z_score_peso_talla": 0.1,
        "sexo": "F",
        "altitud_msnm": 3350,
        "recibe_suplemento_hierro": True,
        "adherencia_suplementacion": "ALTA",
    }
    r2 = client.post("/api/history", json=control_2, headers=auth_headers)
    assert r2.status_code == 201
    assert r2.json()["paciente_id"] == patient_uuid

    # Consultar historial paginado
    hist_resp = client.get("/api/history?codigo_anonimo=PAC-LONG9001", headers=auth_headers)
    assert hist_resp.status_code == 200
    assert hist_resp.json()["total"] == 2

    # Consultar evolución longitudinal del paciente
    long_resp = client.get(
        f"/api/history/patient/{patient_uuid}", headers=auth_headers
    )
    assert long_resp.status_code == 200
    long_data = long_resp.json()
    assert long_data["total_controles"] == 2
    assert long_data["tendencia"] == "MEJORANDO"
    assert long_data["variacion_riesgo_puntos"] < 0

    # Consultar Dashboard Principal
    dash_resp = client.get("/api/dashboard/summary", headers=auth_headers)
    assert dash_resp.status_code == 200
    dash = dash_resp.json()
    assert dash["total_tamizajes"] == 2
    assert dash["total_pacientes_unicos"] == 1
    assert 0.0 <= dash["porcentaje_riesgo_detectado"] <= 100.0
