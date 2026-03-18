from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
import structlog

from app.core.config import settings
from app.core.database import engine
from app.api.v1.router import api_router
from app.core.middleware import TenantMiddleware, RequestIDMiddleware
from prometheus_fastapi_instrumentator import Instrumentator

logger = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting Magic Recruit API", env=settings.APP_ENV)
    # Load embedding model into memory once at startup
    from app.services.embedding_service import EmbeddingService
    await EmbeddingService.initialize()
    yield
    logger.info("Shutting down Magic Recruit API")


app = FastAPI(
    title="Magic Recruit API",
    description="AI-powered recruitment platform by genniesphere.ai",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs" if settings.APP_ENV != "production" else None,
    redoc_url="/api/redoc" if settings.APP_ENV != "production" else None,
)

# ─── Middleware ───────────────────────────────────────────
app.add_middleware(RequestIDMiddleware)
app.add_middleware(TenantMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["*"])

# ─── Prometheus metrics ───────────────────────────────────
Instrumentator().instrument(app).expose(app, endpoint="/metrics")

# ─── Routes ───────────────────────────────────────────────
app.include_router(api_router, prefix="/api/v1")


@app.get("/health")
async def health():
    return {"status": "ok", "env": settings.APP_ENV}
