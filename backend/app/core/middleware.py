import uuid
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
import structlog

logger = structlog.get_logger()


class RequestIDMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        request_id = str(uuid.uuid4())
        request.state.request_id = request_id
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response


class TenantMiddleware(BaseHTTPMiddleware):
    """
    Extracts tenant slug from subdomain or X-Tenant-Slug header.
    e.g. acme.app.genniesphere.ai → tenant slug = "acme"
    """
    async def dispatch(self, request: Request, call_next):
        tenant_slug = request.headers.get("X-Tenant-Slug")
        if not tenant_slug:
            host = request.headers.get("host", "")
            parts = host.split(".")
            if len(parts) >= 3:
                tenant_slug = parts[0]
        request.state.tenant_slug = tenant_slug
        return await call_next(request)
