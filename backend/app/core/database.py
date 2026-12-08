import logging
import re
from typing import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """Clase declarativa base para las entidades relacionales SQLAlchemy 2.0."""


def sync_user_table_schema(target_engine: Engine) -> None:
    """
    Sincroniza de forma idempotente las columnas e índices de autenticación en la tabla `usuarios`
    tanto para PostgreSQL 16 como para SQLite, y rellena `username` en cuentas previas sin alias.
    """
    try:
        inspector = inspect(target_engine)
        if "usuarios" not in inspector.get_table_names():
            return

        existing_cols = {col["name"] for col in inspector.get_columns("usuarios")}
        is_pg = target_engine.dialect.name == "postgresql"
        ts_type = "TIMESTAMPTZ" if is_pg else "DATETIME"

        ddl_statements: list[str] = []
        if "username" not in existing_cols:
            ddl_statements.append("ALTER TABLE usuarios ADD COLUMN username VARCHAR(60)")
        if "nombre_completo" not in existing_cols:
            ddl_statements.append("ALTER TABLE usuarios ADD COLUMN nombre_completo VARCHAR(120)")
        if "ultimo_acceso" not in existing_cols:
            ddl_statements.append(f"ALTER TABLE usuarios ADD COLUMN ultimo_acceso {ts_type}")

        with target_engine.begin() as conn:
            for stmt in ddl_statements:
                conn.execute(text(stmt))
            conn.execute(
                text("CREATE UNIQUE INDEX IF NOT EXISTS ix_usuarios_username ON usuarios (username)")
            )

            # Completar username automáticamente en cuentas previas que aún tengan NULL
            rows = conn.execute(
                text("SELECT id, email, username FROM usuarios")
            ).fetchall()
            taken = {str(r[2]).strip().lower() for r in rows if r[2]}
            for row_id, email, current_username in rows:
                if current_username or not email:
                    continue
                base_alias = re.sub(r"[^a-z0-9._-]", "", str(email).split("@")[0].strip().lower())
                if len(base_alias) < 3:
                    base_alias = f"usr.{base_alias}" if base_alias else "usuario"
                candidate = base_alias[:48]
                suffix = 2
                while candidate in taken:
                    candidate = f"{base_alias[:44]}{suffix}"
                    suffix += 1
                taken.add(candidate)
                conn.execute(
                    text("UPDATE usuarios SET username = :uname WHERE id = :uid"),
                    {"uname": candidate, "uid": row_id},
                )
    except Exception as exc:
        logger.warning("Aviso al sincronizar esquema evolutivo de usuarios: %s", exc)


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
sync_user_table_schema(engine)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)


def get_db() -> Generator[Session, None, None]:
    """Dependencia FastAPI que provee una sesión transaccional por petición."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
