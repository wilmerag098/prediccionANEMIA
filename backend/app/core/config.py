from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Configuración centralizada y tipada del backend mediante variables de entorno."""

    model_config = SettingsConfigDict(
        env_file=(str(PROJECT_ROOT / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    APP_NAME: str = "PrediSalud API - Sistema de Predicción y Prevención de Anemia Infantil"
    APP_VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"

    # PostgreSQL 16 como motor relacional principal
    DATABASE_URL: str = (
        "postgresql+psycopg://anemia_admin:anemia_secure_2026@localhost:5432/anemia_infantil_db"
    )
    ALLOW_SQLITE_FALLBACK: bool = True
    SQLITE_FALLBACK_URL: str = f"sqlite:///{PROJECT_ROOT / 'anemia_local_dev.sqlite3'}"

    # Seguridad JWT
    JWT_SECRET_KEY: str = (
        "c8f92e41a7b04d6391e85c20f74d3b19a6e28c54f01b7d93e4a26c80b51f9d37"
    )
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    # CORS
    CORS_ORIGINS: str = "http://localhost:4200,http://127.0.0.1:4200"

    # Rate Limiting (peticiones por ventana de 60 segundos)
    RATE_LIMIT_PREDICT_PER_MINUTE: int = 30
    RATE_LIMIT_AUTH_PER_MINUTE: int = 15
    RATE_LIMIT_DEFAULT_PER_MINUTE: int = 120

    # Ruta del modelo entrenado XGBoost (.pkl)
    MODEL_PATH: str = str(PROJECT_ROOT / "modelo_xgboost_anemia.pkl")

    # Semilla demostrativa inicial
    SEED_DEMO_DATA: bool = True

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def resolved_model_path(self) -> Path:
        candidate = Path(self.MODEL_PATH)
        if candidate.is_absolute() and candidate.exists():
            return candidate
        root_candidate = PROJECT_ROOT / self.MODEL_PATH
        if root_candidate.exists():
            return root_candidate
        return candidate

    @field_validator("JWT_SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        if len(value.strip()) < 32:
            raise ValueError("JWT_SECRET_KEY debe tener al menos 32 caracteres por seguridad.")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
