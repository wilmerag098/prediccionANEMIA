from collections import defaultdict, deque
import threading
import time
from typing import Callable

from fastapi import Request

from app.core.exceptions import RateLimitExceededError


class SlidingWindowRateLimiter:
    """Limitador de tasa en memoria seguro para hilos (Sliding Window) para proteger el modelo ML y la API."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()
        self.enabled: bool = True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    def check(self, key: str, max_requests: int, window_seconds: int = 60) -> tuple[int, int]:
        """Verifica cuota disponible; lanza RateLimitExceededError (HTTP 429) si se supera el umbral."""
        if not self.enabled or max_requests <= 0:
            return max_requests, window_seconds

        now = time.monotonic()
        cutoff = now - window_seconds

        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - bucket[0])) + 1)
                raise RateLimitExceededError(
                    message=(
                        f"Se superó el límite de seguridad de {max_requests} peticiones "
                        f"cada {window_seconds} segundos para este recurso."
                    ),
                    retry_after=retry_after,
                )

            bucket.append(now)
            remaining = max(0, max_requests - len(bucket))
            return remaining, window_seconds


rate_limiter = SlidingWindowRateLimiter()


def get_client_identifier(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "anonymous-client"


def rate_limit_dependency(scope: str, max_requests_getter: Callable[[], int]) -> Callable:
    """Genera una dependencia FastAPI reutilizable para aplicar Rate Limiting por endpoint."""

    def _enforce(request: Request) -> None:
        client_id = get_client_identifier(request)
        max_requests = max_requests_getter()
        rate_limiter.check(f"{scope}:{client_id}", max_requests=max_requests, window_seconds=60)

    return _enforce
