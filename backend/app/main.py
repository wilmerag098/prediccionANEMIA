from contextlib import asynccontextmanager
import logging
from typing import AsyncGenerator, Dict

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

import app.models  # noqa: F401 - Registra entidades en Base.metadata
from app.api.routes import auth, dashboard, education, health_centers, history, predict
from app.core.config import get_settings
from app.core.database import (
    ACTIVE_DB_BACKEND,
    Base,
    SessionLocal,
    engine,
    sync_user_table_schema,
)
from app.core.exceptions import register_exception_handlers
from app.services.ml_service import ml_service
from app.services.seed_service import seed_initial_data

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    settings = get_settings()
    # 1. Cargar modelo XGBoost entrenado (.pkl) en memoria al iniciar
    ml_service.load_model()

    # 2. Garantizar esquema relacional y columnas evolutivas de autenticación
    Base.metadata.create_all(bind=engine)
    sync_user_table_schema(engine)

    # 3. Semilla inicial idempotente si corresponde
    if settings.SEED_DEMO_DATA:
        with SessionLocal() as db:
            seed_initial_data(db)

    logger.info(
        "%s v%s lista [BD=%s | Modelo=%s]",
        settings.APP_NAME,
        settings.APP_VERSION,
        ACTIVE_DB_BACKEND,
        ml_service.version_label,
    )
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=(
            "API RESTful clínica y educativa para la predicción temprana y prevención de "
            "anemia infantil mediante Machine Learning (XGBoost + Tree-SHAP), validación "
            "estricta Pydantic, anonimización por UUIDs y autenticación segura JWT."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # Configuración estricta de CORS para restringir orígenes externos no autorizados
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept", "X-Requested-With"],
    )

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next) -> Response:
        response: Response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.url.path.startswith("/api/predict") or request.url.path.startswith("/api/history"):
            response.headers["Cache-Control"] = "no-store"
        return response

    register_exception_handlers(app)

    prefix = settings.API_PREFIX
    app.include_router(auth.router, prefix=prefix)
    app.include_router(predict.router, prefix=prefix)
    app.include_router(history.router, prefix=prefix)
    app.include_router(dashboard.router, prefix=prefix)
    app.include_router(education.router, prefix=prefix)
    app.include_router(health_centers.router, prefix=prefix)

    @app.get("/api/health", tags=["Salud del Sistema"])
    def healthcheck() -> Dict[str, object]:
        return {
            "status": "healthy",
            "service": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "database_backend": ACTIVE_DB_BACKEND,
            "ml_model_loaded": ml_service.is_loaded,
            "ml_model_version": ml_service.version_label,
        }

    return app


app = create_app()
