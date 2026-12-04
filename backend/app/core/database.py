import logging
from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """Clase declarativa base para las entidades relacionales SQLAlchemy 2.0."""


def _build_engine() -> tuple[Engine, str]:
    settings = get_settings()
    db_url = settings.DATABASE_URL

    if db_url.startswith("sqlite"):
        engine = create_engine(
            db_url,
            connect_args={"check_same_thread": False},
            future=True,
        )
        return engine, "sqlite"

    try:
        pg_engine = create_engine(
            db_url,
            pool_pre_ping=True,
            pool_size=10,
            max_overflow=20,
            connect_args={"connect_timeout": 3},
            future=True,
        )
        with pg_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        logger.info("Conexión establecida exitosamente con PostgreSQL 16.")
        return pg_engine, "postgresql"
    except Exception as exc:
        if settings.ALLOW_SQLITE_FALLBACK and settings.APP_ENV != "production":
            logger.warning(
                "PostgreSQL 16 no disponible en este instante (%s). "
                "Activando motor relacional local de respaldo para continuidad de desarrollo.",
                exc.__class__.__name__,
            )
            fallback_engine = create_engine(
                settings.SQLITE_FALLBACK_URL,
                connect_args={"check_same_thread": False},
                future=True,
            )
            return fallback_engine, "sqlite_fallback"
        raise


engine, ACTIVE_DB_BACKEND = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)


def get_db() -> Generator[Session, None, None]:
    """Dependencia FastAPI que provee una sesión transaccional por petición."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
