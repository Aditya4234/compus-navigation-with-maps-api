import time
from collections import defaultdict
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
import logging
logger = logging.getLogger("campusnav")

class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, requests_per_minute: int = 60):
        super().__init__(app)
        self.rpm = requests_per_minute
        self.hits = defaultdict(list)

    async def dispatch(self, request: Request, call_next):
        start = time.time()
        ip = request.client.host if request.client else "unknown"
        now = time.time()
        window = [t for t in self.hits[ip] if now - t < 60]
        self.hits[ip] = window
        if len(window) >= self.rpm:
            logger.warning(f"rate limited {ip} {request.url.path}")
            return Response('{"success":false,"detail":"Rate limit exceeded"}', status_code=429, media_type="application/json")
        self.hits[ip].append(now)
        response = await call_next(request)
        duration = (time.time() - start) * 1000
        logger.info(f"{request.method} {request.url.path} {response.status_code} {duration:.1f}ms ip={ip}")
        response.headers["X-Response-Time"] = f"{duration:.1f}ms"
        return response
