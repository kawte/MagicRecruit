"""
API v1 Router — all endpoint groups
"""
from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth, jobs, profiles, scores, tenants, ingest, health, files, admin
)

api_router = APIRouter()

api_router.include_router(auth.router,     prefix="/auth",     tags=["Auth"])
api_router.include_router(admin.router,    prefix="/admin",    tags=["Super Admin"])
api_router.include_router(tenants.router,  prefix="/tenants",  tags=["Tenants"])
api_router.include_router(jobs.router,     prefix="/jobs",      tags=["Jobs"])
api_router.include_router(profiles.router, prefix="/profiles",  tags=["Profiles"])
api_router.include_router(scores.router,   prefix="/scores",    tags=["Scores"])
api_router.include_router(ingest.router,   prefix="/ingest",    tags=["Ingest"])
api_router.include_router(files.router,    prefix="/files",     tags=["Files"])
api_router.include_router(health.router,   prefix="/health",    tags=["Health"])
