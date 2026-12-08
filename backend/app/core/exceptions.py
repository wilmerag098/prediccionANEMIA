import logging
import uuid
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Excepción base controlada de la aplicación (nunca expone trazas internas)."""

    def __init__(
        self,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        error_code: str = "BAD_REQUEST",
        details: Optional[List[Dict[str, Any]]] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code
        self.details = details or []


class BadRequestError(AppError):
    def __init__(self, message: str, details: Optional[List[Dict[str, Any]]] = None) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="BAD_REQUEST",
            details=details,
        )


class UnauthorizedError(AppError):
    def __init__(self, message: str = "No autorizado. Se requiere autenticación JWT válida.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="UNAUTHORIZED",
        )


class ForbiddenError(AppError):
    def __init__(self, message: str = "Acceso denegado para el rol actual.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="FORBIDDEN",
        )


class NotFoundError(AppError):
    def __init__(self, message: str = "El recurso solicitado no fue encontrado.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="NOT_FOUND",
        )


class ConflictError(AppError):
    def __init__(self, message: str = "Conflicto con el estado actual del recurso.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_409_CONFLICT,
            error_code="CONFLICT",
        )


class RateLimitExceededError(AppError):
    def __init__(
        self,
        message: str = "Límite de peticiones excedido. Intente nuevamente en unos segundos.",
        retry_after: int = 60,
    ) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            error_code="RATE_LIMIT_EXCEEDED",
        )
        self.retry_after = retry_after


class ModelInferenceError(AppError):
    def __init__(
        self,
        message: str = "Error interno al procesar la inferencia del modelo clínico.",
    ) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            error_code="MODEL_INFERENCE_ERROR",
        )


def register_exception_handlers(app: FastAPI) -> None:
    """Registra manejadores globales HTTP estándar (400, 401, 403, 404, 429, 500) sin exponer stacktraces."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        headers: Dict[str, str] = {}
        if exc.status_code == status.HTTP_401_UNAUTHORIZED:
            headers["WWW-Authenticate"] = "Bearer"
        if isinstance(exc, RateLimitExceededError):
            headers["Retry-After"] = str(exc.retry_after)

        return JSONResponse(
            status_code=exc.status_code,
            headers=headers,
            content={
                "status": exc.status_code,
                "error": exc.error_code,
                "message": exc.message,
                "details": exc.details,
                "path": request.url.path,
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        formatted_errors: List[Dict[str, Any]] = []
        for err in exc.errors():
            loc_parts = [str(part) for part in err.get("loc", []) if part != "body"]
            field_name = ".".join(loc_parts) if loc_parts else "payload"
            raw_msg = str(err.get("msg", "Valor inválido"))
            if raw_msg.startswith("Value error, "):
                raw_msg = raw_msg[len("Value error, "):]
            elif "not a valid email address" in raw_msg.lower():
                raw_msg = "Ingrese un correo electrónico válido (ej. usuario@dominio.pe)."
            elif "at least 8 characters" in raw_msg.lower():
                raw_msg = "La contraseña debe tener al menos 8 caracteres."
            elif "at least 6 characters" in raw_msg.lower():
                raw_msg = "La contraseña debe tener al menos 6 caracteres."

            formatted_errors.append(
                {
                    "field": field_name,
                    "message": raw_msg,
                    "type": err.get("type", "validation_error"),
                }
            )

        top_message = "Datos clínicos o de entrada inválidos. Verifique los rangos permitidos."
        if request.url.path.startswith("/api/auth") and formatted_errors:
            top_message = formatted_errors[0]["message"]

        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "status": status.HTTP_400_BAD_REQUEST,
                "error": "BAD_REQUEST",
                "message": top_message,
                "details": formatted_errors,
                "path": request.url.path,
            },
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(
        request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "status": exc.status_code,
                "error": f"HTTP_{exc.status_code}",
                "message": str(exc.detail),
                "details": [],
                "path": request.url.path,
            },
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_exception(request: Request, exc: Exception) -> JSONResponse:
        correlation_id = str(uuid.uuid4())
        logger.exception(
            "Error interno no controlado [correlation_id=%s] en %s %s: %s",
            correlation_id,
            request.method,
            request.url.path,
            exc.__class__.__name__,
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "status": status.HTTP_500_INTERNAL_SERVER_ERROR,
                "error": "INTERNAL_SERVER_ERROR",
                "message": (
                    "Ocurrió un error interno del servidor al procesar la solicitud. "
                    "Por seguridad no se exponen detalles técnicos internos."
                ),
                "correlation_id": correlation_id,
                "details": [],
                "path": request.url.path,
            },
        )
