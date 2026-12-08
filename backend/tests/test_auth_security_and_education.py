from typing import Dict
from fastapi.testclient import TestClient


def test_endpoints_protected_by_jwt_return_401_without_token(client: TestClient) -> None:
    resp = client.get("/api/dashboard/summary")
    assert resp.status_code == 401
    assert resp.json()["error"] == "UNAUTHORIZED"

    tampered = client.get(
        "/api/history", headers={"Authorization": "Bearer token.invalido.manipulado"}
    )
    assert tampered.status_code == 401


def test_register_login_and_rbac_permissions(
    client: TestClient,
    auth_headers: Dict[str, str],
    admin_headers: Dict[str, str],
) -> None:
    reg_resp = client.post(
        "/api/auth/register",
        json={
            "email": "nuevo.nutricionista@salud.gob.pe",
            "password": "Nutri2026Password",
            "rol": "personal_salud",
            "especialidad": "Nutrición Pediátrica",
            "colegiatura_referencia": "CNP-4821",
        },
    )
    assert reg_resp.status_code == 201
    token_data = reg_resp.json()
    assert "access_token" in token_data

    login_resp = client.post(
        "/api/auth/login",
        json={
            "email": "nuevo.nutricionista@salud.gob.pe",
            "password": "Nutri2026Password",
        },
    )
    assert login_resp.status_code == 200

    # Personal no admin no puede crear centros de salud (403 Forbidden)
    new_center = {
        "codigo_renipress": "00009911",
        "nombre": "C.S. Alto Andino",
        "red_salud": "Red Huancavelica",
        "departamento": "Huancavelica",
        "provincia": "Huancavelica",
        "distrito": "Ascensión",
        "altitud_msnm": 3680,
        "categoria": "I-3",
    }
    forbidden_resp = client.post(
        "/api/health-centers", json=new_center, headers=auth_headers
    )
    assert forbidden_resp.status_code == 403

    created_center = client.post(
        "/api/health-centers", json=new_center, headers=admin_headers
    )
    assert created_center.status_code == 201


def test_login_with_username_email_prefix_and_forgot_password(client: TestClient) -> None:
    reg_resp = client.post(
        "/api/auth/register",
        json={
            "email": "dra.quispe@minsa.gob.pe",
            "username": "dra.quispe",
            "nombre_completo": "Dra. Ana Quispe",
            "password": "PrediSalud2026!",
            "rol": "personal_salud",
            "especialidad": "Enfermería CRED",
        },
    )
    assert reg_resp.status_code == 201
    created_user = reg_resp.json()["user"]
    assert created_user["username"] == "dra.quispe"
    assert created_user["nombre_completo"] == "Dra. Ana Quispe"

    # Ingreso mediante nombre de usuario
    by_username = client.post(
        "/api/auth/login",
        json={"email": "dra.quispe", "password": "PrediSalud2026!"},
    )
    assert by_username.status_code == 200
    assert by_username.json()["user"]["email"] == "dra.quispe@minsa.gob.pe"

    # Ingreso mediante prefijo único de correo existente en fixture
    by_prefix = client.post(
        "/api/auth/login",
        json={"identifier": "obstetra.test", "password": "TestPass123!"},
    )
    assert by_prefix.status_code == 200

    # Solicitud de recuperación de contraseña
    forgot_resp = client.post(
        "/api/auth/forgot-password",
        json={"identifier": "dra.quispe"},
    )
    assert forgot_resp.status_code == 200
    assert forgot_resp.json()["status"] == "sent"

    # Disponibilidad en tiempo real y resolución automática de colisión de usuario sugerido
    avail = client.get("/api/auth/check-availability?email=dra.quispe@minsa.gob.pe&username=dra.quispe")
    assert avail.status_code == 200
    assert avail.json()["email_available"] is False
    assert avail.json()["username_available"] is False
    assert avail.json()["suggested_username"] == "dra.quispe2"

    reg_collision_auto = client.post(
        "/api/auth/register",
        json={
            "email": "dra.quispe@gmail.com",
            "username": "dra.quispe",
            "username_auto": True,
            "nombre_completo": "",
            "centro_salud_id": "",
            "password": "PrediSalud2026!",
        },
    )
    assert reg_collision_auto.status_code == 201
    auto_user = reg_collision_auto.json()["user"]
    assert auto_user["username"] == "dra.quispe2"
    assert auto_user["ultimo_acceso"] is not None


def test_cors_allows_angular_origin_and_blocks_unknown_origin(client: TestClient) -> None:
    allowed = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:4200",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:4200"

    disallowed = client.options(
        "/api/health",
        headers={
            "Origin": "https://malicious-external-site.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in disallowed.headers


def test_educational_module_by_child_age_and_altitude(client: TestClient) -> None:
    guide_resp = client.get("/api/education/guide?edad_meses=9")
    assert guide_resp.status_code == 200
    guide = guide_resp.json()
    assert guide["etapa_seleccionada"]["id"] == "9-11m"
    assert len(guide["alimentos_ricos_hierro"]) >= 10

    alt_resp = client.get("/api/education/altitude-adjustment?altitud_msnm=3825")
    assert alt_resp.status_code == 200
    alt_data = alt_resp.json()
    assert alt_data["ajuste_hb_g_dl"] > 2.5
    assert alt_data["corte_normal_nino_6_59m_g_dl"] > 13.5
