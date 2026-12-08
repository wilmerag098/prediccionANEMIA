-- =============================================================================
-- Inicialización PostgreSQL 16 - PrediSalud: Sistema de Predicción y Prevención de Anemia Infantil
-- Cumplimiento de Privacidad Médica: Identificadores UUID y Anonimización de Pacientes
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Nota: Las tablas relacionales (centros_salud, usuarios, pacientes_anonimos,
-- predicciones_tamizaje) son gestionadas de forma idempotente por SQLAlchemy 2.0 / Alembic,
-- garantizando consistencia estricta entre el esquema PostgreSQL 16 y el dominio de aplicación.

CREATE TABLE IF NOT EXISTS centros_salud (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo_renipress VARCHAR(20) UNIQUE NOT NULL,
    nombre VARCHAR(180) NOT NULL,
    red_salud VARCHAR(120) NOT NULL,
    departamento VARCHAR(80) NOT NULL,
    provincia VARCHAR(80) NOT NULL,
    distrito VARCHAR(80) NOT NULL,
    altitud_msnm INTEGER NOT NULL DEFAULT 0 CHECK (altitud_msnm >= 0 AND altitud_msnm <= 6000),
    categoria VARCHAR(15) NOT NULL DEFAULT 'I-3',
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(160) UNIQUE NOT NULL,
    username VARCHAR(60) UNIQUE,
    nombre_completo VARCHAR(120),
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(30) NOT NULL DEFAULT 'personal_salud',
    especialidad VARCHAR(100) NOT NULL DEFAULT 'Enfermería CRED / Pediatría',
    colegiatura_hash VARCHAR(80),
    centro_salud_id UUID REFERENCES centros_salud(id) ON DELETE SET NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    ultimo_acceso TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_usuarios_email_lower ON usuarios (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS ix_usuarios_username ON usuarios (username);

CREATE TABLE IF NOT EXISTS pacientes_anonimos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo_anonimo VARCHAR(32) UNIQUE NOT NULL,
    sexo VARCHAR(1) NOT NULL CHECK (sexo IN ('M', 'F')),
    altitud_residencia_msnm INTEGER NOT NULL DEFAULT 0 CHECK (altitud_residencia_msnm >= 0 AND altitud_residencia_msnm <= 6000),
    centro_salud_id UUID REFERENCES centros_salud(id) ON DELETE SET NULL,
    creado_por_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS predicciones_tamizaje (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id UUID NOT NULL REFERENCES pacientes_anonimos(id) ON DELETE CASCADE,
    usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    centro_salud_id UUID REFERENCES centros_salud(id) ON DELETE SET NULL,

    -- 7 Biomarcadores del Modelo XGBoost
    edad_meses INTEGER NOT NULL CHECK (edad_meses >= 1 AND edad_meses <= 60),
    peso_kg DOUBLE PRECISION NOT NULL CHECK (peso_kg >= 2.0 AND peso_kg <= 35.0),
    talla_cm DOUBLE PRECISION NOT NULL CHECK (talla_cm >= 45.0 AND talla_cm <= 130.0),
    hemoglobina_madre DOUBLE PRECISION NOT NULL CHECK (hemoglobina_madre >= 4.0 AND hemoglobina_madre <= 20.0),
    z_score_talla_edad DOUBLE PRECISION NOT NULL CHECK (z_score_talla_edad >= -6.0 AND z_score_talla_edad <= 6.0),
    z_score_peso_edad DOUBLE PRECISION NOT NULL CHECK (z_score_peso_edad >= -6.0 AND z_score_peso_edad <= 6.0),
    z_score_peso_talla DOUBLE PRECISION NOT NULL CHECK (z_score_peso_talla >= -6.0 AND z_score_peso_talla <= 6.0),

    -- Variables Clínicas y Epidemiológicas Complementarias
    sexo VARCHAR(1) NOT NULL DEFAULT 'F',
    altitud_msnm INTEGER NOT NULL DEFAULT 0,
    ajuste_hb_altitud DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    lactancia_tipo VARCHAR(30) NOT NULL DEFAULT 'COMPLEMENTARIA',
    recibe_suplemento_hierro BOOLEAN NOT NULL DEFAULT FALSE,
    adherencia_suplementacion VARCHAR(20) NOT NULL DEFAULT 'NO_APLICA',
    episodios_infeccion_recientes BOOLEAN NOT NULL DEFAULT FALSE,
    observaciones_clinicas VARCHAR(500),

    -- Resultados del Modelo XGBoost y Evaluación Clínica
    prediccion_anemia BOOLEAN NOT NULL,
    probabilidad_riesgo DOUBLE PRECISION NOT NULL CHECK (probabilidad_riesgo >= 0.0 AND probabilidad_riesgo <= 1.0),
    nivel_riesgo VARCHAR(20) NOT NULL,
    diagnostico_texto VARCHAR(160) NOT NULL,
    estado_nutricional VARCHAR(120) NOT NULL,
    factores_impacto JSONB NOT NULL DEFAULT '[]'::jsonb,
    plan_intervencion JSONB NOT NULL DEFAULT '{}'::jsonb,
    version_modelo VARCHAR(30) NOT NULL DEFAULT 'XGBoost-3.4.1',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_predicciones_paciente_fecha ON predicciones_tamizaje(paciente_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_predicciones_nivel_riesgo ON predicciones_tamizaje(nivel_riesgo);
CREATE INDEX IF NOT EXISTS idx_predicciones_centro_salud ON predicciones_tamizaje(centro_salud_id);
CREATE INDEX IF NOT EXISTS idx_predicciones_created_at ON predicciones_tamizaje(created_at DESC);
