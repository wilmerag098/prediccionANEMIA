import os
from typing import Dict, Generator

# Garantizar que las pruebas unitarias usen siempre BD aislada en memoria sin tocar .env ni producción
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["ALLOW_SQLITE_FALLBACK"] = "true"

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401
from app.core.database import Base, get_db
from app.core.rate_limit import rate_limiter
from app.core.security import create_access_token, hash_password
from app.main import create_app
from app.models.health_center import HealthCenter
from app.models.user import User


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(
        autocommit=False, autoflush=False, bind=engine, class_=Session
    )
    session = TestingSessionLocal()
    try:
        center = HealthCenter(
            codigo_renipress="TEST0001",
            nombre="C.S. Experimental Pediátrico",
            red_salud="Red Test",
            departamento="Cusco",
            provincia="Cusco",
            distrito="Wanchaq",
            altitud_msnm=3350,
            categoria="I-4",
            activo=True,
        )
        session.add(center)
        session.commit()
        session.refresh(center)

        staff = User(
            email="obstetra.test@salud.gob.pe",
            password_hash=hash_password("TestPass123!"),
            rol="personal_salud",
            especialidad="Enfermería CRED",
            centro_salud_id=center.id,
            activo=True,
        )
        admin = User(
            email="admin.test@salud.gob.pe",
            password_hash=hash_password("AdminPass123!"),
            rol="admin",
            especialidad="Epidemiología",
            centro_salud_id=center.id,
            activo=True,
        )
        session.add_all([staff, admin])
        session.commit()
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session: Session, monkeypatch: pytest.MonkeyPatch) -> Generator[TestClient, None, None]:
    rate_limiter.reset()
    rate_limiter.enabled = True

    app = create_app()
    # Evitar doble semilla global sobre la BD local durante pruebas aisladas
    app.router.lifespan_context = _noop_lifespan

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db

    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client


from contextlib import asynccontextmanager
from fastapi import FastAPI
from app.services.ml_service import ml_service


@asynccontextmanager
async def _noop_lifespan(_app: FastAPI):
    ml_service.load_model()
    yield


@pytest.fixture()
def auth_headers(db_session: Session) -> Dict[str, str]:
    user = db_session.query(User).filter(User.email == "obstetra.test@salud.gob.pe").first()
    assert user is not None
    token = create_access_token(subject=user.id, role=user.rol)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(db_session: Session) -> Dict[str, str]:
    admin = db_session.query(User).filter(User.email == "admin.test@salud.gob.pe").first()
    assert admin is not None
    token = create_access_token(subject=admin.id, role=admin.rol)
    return {"Authorization": f"Bearer {token}"}
