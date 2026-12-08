# PrediSalud — Sistema de Predicción y Prevención de Anemia Infantil

<p align="center">
  <img src="doc/img/logo_predisalud.png" alt="PrediSalud Logo Oficial" width="240" />
</p>

Aplicación web profesional, escalable y segura (**PrediSalud**) diseñada para el personal de salud (CRED, Pediatría, Nutrición, Obstetricia), vigilancia epidemiológica y familias, enfocada en el **diagnóstico temprano de riesgo de anemia infantil (6 a 59 meses)** mediante **Machine Learning (`modelo_xgboost_anemia.pkl`)** y la **prevención nutricional interactiva**.

---

## 1. Arquitectura del Sistema

El sistema implementa una **Arquitectura Cliente-Servidor desacoplada basada en API RESTful** bajo principios de **Clean Code** y **Clean Architecture**:

```mermaid
flowchart LR
    subgraph Cliente["Frontend SPA (Angular 19 + TypeScript)"]
        UI_Dash["Dashboard Epidemiológico"]
        UI_Form["Formulario Clínico 7 Biomarcadores"]
        UI_Gauge["Velocímetro SVG + SHAP"]
        UI_Hist["Historial Longitudinal"]
        UI_Edu["Módulo Educativo Interactivo"]
    end

    subgraph API["Backend RESTful (FastAPI + Python 3.12)"]
        Sec["CORS + Rate Limiter + JWT Auth"]
        Ctrl["Controllers / Routers (/api/*)"]
        Svc["Services (Clinical, Prediction, Auth, Education)"]
        ML["AnemiaMLService (Joblib + XGBoost + Tree-SHAP)"]
        Repo["Repositories (SQLAlchemy 2.0)"]
    end

    subgraph Datos["Persistencia y Modelo"]
        PG[("PostgreSQL 16\nUUIDs Anonimizados")]
        PKL[["modelo_xgboost_anemia.pkl\n(XGBClassifier 200t/d6)"]]
    end

    Cliente <-->|"HTTPS / JSON + Bearer JWT"| Sec
    Sec --> Ctrl --> Svc
    Svc --> ML --> PKL
    Svc --> Repo --> PG
```

---

## 2. Stack Tecnológico

| Capa | Tecnología | Rol en el Sistema |
| :--- | :--- | :--- |
| **Frontend** | Angular 19, TypeScript 5.7, Reactive Forms, Signals, SVG Charts | SPA modular con validación clínica en tiempo real, velocímetro dinámico de riesgo y curvas longitudinales |
| **Backend** | FastAPI, Pydantic v2, Uvicorn | API RESTful de alto rendimiento con validación estricta, manejo estandarizado de errores y Swagger (`/docs`) |
| **Machine Learning** | XGBoost 3.4, Scikit-Learn, Joblib, Pandas, NumPy | Inferencia en memoria sobre `modelo_xgboost_anemia.pkl` y contribuciones locales **Tree-SHAP** por paciente |
| **Base de Datos** | PostgreSQL 16 + SQLAlchemy 2.0 + Psycopg 3 | Modelo relacional anonimizado con UUIDs (`centros_salud`, `usuarios`, `pacientes_anonimos`, `predicciones_tamizaje`) |
| **Seguridad** | PyJWT (HS256), Bcrypt, CORS estricto, Sliding-Window Rate Limiter | Protección de endpoints clínicos, anonimización sin PII y mitigación de abuso del modelo |
| **Testing** | Pytest (Backend) + Jest & Angular Testing Library (Frontend) | Cobertura de inferencia ML, validaciones 400, seguridad 401/403/429, longitudinalidad y componentes UI |

---

## 3. Biomarcadores del Modelo `modelo_xgboost_anemia.pkl`

El clasificador entrenado (`XGBClassifier`, `binary:logistic`, 200 árboles, profundidad máxima 6) evalúa **7 biomarcadores clínicos exactos** acompañados de variables epidemiológicas complementarias:

1. `edad_meses` (`int`, 1 – 60 meses): Edad del niño/a (ventana crítica OMS/MINSA: 6 a 23 meses).
2. `peso_kg` (`float`, 2.0 – 35.0 kg): Peso corporal.
3. `talla_cm` (`float`, 45.0 – 130.0 cm): Longitud o estatura.
4. `hemoglobina_madre` (`float`, 4.0 – 20.0 g/dL): Reserva materna de hemoglobina.
5. `z_score_talla_edad` (`float`, -6.0 a +6.0 DE): Puntaje Z de Talla para la Edad (HAZ).
6. `z_score_peso_edad` (`float`, -6.0 a +6.0 DE): Puntaje Z de Peso para la Edad (WAZ).
7. `z_score_peso_talla` (`float`, -6.0 a +6.0 DE): Puntaje Z de Peso para la Talla (WHZ).

**Campos Clínicos Complementarios integrados:**
- `codigo_anonimo` / `paciente_id` (UUID sin nombres reales para privacidad médica y seguimiento longitudinal).
- `sexo` (`M` / `F`), `centro_salud_id` (IPRESS), `altitud_msnm` (con cálculo automático del ajuste fisiológico de Hb por altitud según ecuación OMS/CDC/MINSA).
- `lactancia_tipo`, `recibe_suplemento_hierro`, `adherencia_suplementacion` y `episodios_infeccion_recientes`.

---

## 4. Estructura del Proyecto (Clean Architecture)

```text
proyectoANEMIA/
├── modelo_xgboost_anemia.pkl        # Modelo entrenado XGBoost cargado en memoria
├── docker-compose.yml               # Servicio PostgreSQL 16 con healthcheck y volumen
├── database/
│   └── init_postgres16.sql          # Esquema relacional DDL PostgreSQL 16 + índices
├── backend/
│   ├── app/
│   │   ├── main.py                  # Bootstrap FastAPI, Lifespan ML, CORS, Seguridad
│   │   ├── core/                    # Config, Database, Security (JWT/Bcrypt), RateLimit, Exceptions
│   │   ├── models/                  # Entidades ORM SQLAlchemy 2.0 (UUIDs)
│   │   ├── schemas/                 # DTOs Pydantic v2 con validación clínica estricta
│   │   ├── repositories/            # Capa de acceso a datos desacoplada
│   │   ├── services/                # Lógica clínica, ML + SHAP, Dashboard, Educación, Semilla
│   │   └── api/routes/              # Controladores REST (/predict, /history, /dashboard, /education, /auth)
│   └── tests/                       # Suite de pruebas unitarias e integración con Pytest
└── frontend/
    ├── src/app/
    │   ├── core/                    # Modelos TS, Servicios API/Auth, Interceptor JWT, Guard
    │   ├── shared/components/       # Velocímetro clínico SVG (RiskGaugeComponent)
    │   └── features/                # Dashboard, Tamizaje Clínico, Historial Longitudinal, Módulo Educativo, Login
    └── jest.config.js               # Configuración de pruebas unitarias Jest + Testing Library
```

---

## 5. Puesta en Marcha Rápida

### Paso 1: Base de Datos PostgreSQL 16
```bash
cp .env.example .env
docker compose up -d postgres
```
*(Nota: En entorno local de desarrollo, si el contenedor Docker de PostgreSQL 16 aún no está iniciado, el backend cuenta con respaldo relacional automático configurable mediante `ALLOW_SQLITE_FALLBACK=true` para garantizar continuidad inmediata).*

### Paso 2: Iniciar el Backend (FastAPI + XGBoost)
```bash
uv sync
PYTHONPATH=backend .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
- **API Base:** `http://localhost:8000/api`
- **Documentación Interactiva Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`

### Paso 3: Iniciar el Frontend (Angular SPA)
```bash
cd frontend
npm install
npm start
```
- **Aplicación Web:** `http://localhost:4200`

### Credenciales Demostrativas Precargadas
| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| **Personal de Salud (CRED)** | `medico@salud-infantil.gob.pe` | `Salud2026!Secure` |
| **Administrador Epidemiológico** | `admin@salud-infantil.gob.pe` | `Admin2026!Secure` |

---

## 6. Ejecución de Pruebas Automatizadas

### Backend (Pytest)
```bash
.venv/bin/pytest -v
```

### Frontend (Jest + Angular Testing Library)
```bash
cd frontend && npm run test:ci
```

---

## 7. Control de Versiones (Flujo GitHub / GitFlow)
El repositorio organiza su ciclo de vida en ramas estructuradas:
- `main`: Versión estable lista para producción.
- `develop`: Rama de integración continua de módulos.
- `feature/backend-ml-api`: Motor predictivo XGBoost, API FastAPI, PostgreSQL 16 y pruebas Pytest.
- `feature/frontend-angular-spa`: Interfaz clínica Angular + TypeScript, visualizaciones SVG y pruebas Jest.
- `feature/docs-and-devops`: Infraestructura Docker Compose, inicialización SQL y documentación técnica.
