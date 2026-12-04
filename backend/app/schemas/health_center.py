from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class HealthCenterCreate(BaseModel):
    codigo_renipress: str = Field(..., min_length=4, max_length=20, pattern=r"^[A-Z0-9\-]+$")
    nombre: str = Field(..., min_length=4, max_length=180)
    red_salud: str = Field(..., min_length=3, max_length=120)
    departamento: str = Field(..., min_length=3, max_length=80)
    provincia: str = Field(..., min_length=3, max_length=80)
    distrito: str = Field(..., min_length=3, max_length=80)
    altitud_msnm: int = Field(default=0, ge=0, le=5500)
    categoria: str = Field(default="I-3", min_length=2, max_length=15)


class HealthCenterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    codigo_renipress: str
    nombre: str
    red_salud: str
    departamento: str
    provincia: str
    distrito: str
    altitud_msnm: int
    categoria: str
    activo: bool
    created_at: datetime
