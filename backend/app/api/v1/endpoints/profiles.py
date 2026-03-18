from __future__ import annotations
import os
import uuid
import shutil
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, text, func
from pydantic import BaseModel
from datetime import datetime

from app.core.database import get_db
from app.models.models import Profile, ParseStatus, IngestSource
from app.core.auth import get_current_user
from app.core.config import settings
from app.core.tasks import parse_resume_task

router = APIRouter()

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".doc"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB


class ProfileOut(BaseModel):
    id: uuid.UUID
    full_name: str
    email: Optional[str]
    current_title: Optional[str]
    current_company: Optional[str]
    total_experience_months: int
    skills: List[str]
    health_score: Optional[float]
    health_breakdown: Optional[dict]
    parse_status: ParseStatus
    ingest_source: IngestSource
    notice_period_days: Optional[int]
    employment_history: list
    file_name: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# ─── Upload single or bulk resumes ───────────────────────
@router.post("/upload", status_code=202)
async def upload_resumes(
    files: List[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if len(files) > 50:
        raise HTTPException(400, "Max 50 files per upload")

    queued = []
    storage_dir = os.path.join(settings.RESUME_STORAGE_PATH, str(current_user.tenant_id))
    os.makedirs(storage_dir, exist_ok=True)

    for file in files:
        ext = os.path.splitext(file.filename or "")[1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            continue

        content = await file.read()
        if len(content) > MAX_FILE_SIZE:
            continue

        file_id = uuid.uuid4()
        file_path = os.path.join(storage_dir, f"{file_id}{ext}")
        with open(file_path, "wb") as f:
            f.write(content)

        profile = Profile(
            id=file_id,
            tenant_id=current_user.tenant_id,
            full_name=file.filename or "Unknown",
            file_name=file.filename,
            file_path=file_path,
            ingest_source=IngestSource.upload,
            parse_status=ParseStatus.pending,
        )
        db.add(profile)
        await db.commit()

        # Dispatch to Celery
        parse_resume_task.delay(str(profile.id), file_path)
        queued.append(str(profile.id))

    return {"queued": len(queued), "profile_ids": queued}


# ─── List profiles with filters ──────────────────────────
@router.get("/", response_model=List[ProfileOut])
async def list_profiles(
    job_id: Optional[uuid.UUID] = None,
    min_score: float = 0,
    max_score: float = 100,
    min_experience_years: float = 0,
    health_min: float = 0,
    parse_status: Optional[ParseStatus] = None,
    skill: Optional[str] = None,        # filter by specific skill
    search: Optional[str] = None,        # semantic search query
    limit: int = Query(50, le=200),
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    # If semantic search, use pgvector
    if search:
        return await _semantic_search(search, current_user.tenant_id, limit, db)

    # If filtering by job, join through scores
    if job_id:
        q = (
            select(Profile)
            .join(Profile.scores)
            .where(
                Profile.tenant_id == current_user.tenant_id,
                Profile.scores.any(
                    and_(
                        text("profile_scores.job_id = :jid").bindparams(jid=job_id),
                        text("profile_scores.total_score >= :min").bindparams(min=min_score),
                        text("profile_scores.total_score <= :max").bindparams(max=max_score),
                    )
                ),
            )
            .order_by(text("profile_scores.total_score DESC"))
        )
    else:
        q = select(Profile).where(Profile.tenant_id == current_user.tenant_id)

    # Common filters
    if parse_status:
        q = q.where(Profile.parse_status == parse_status)
    if min_experience_years > 0:
        q = q.where(Profile.total_experience_months >= min_experience_years * 12)
    if health_min > 0:
        q = q.where(Profile.health_score >= health_min)
    if skill:
        q = q.where(Profile.skills.any(skill.lower()))

    q = q.limit(limit).offset(offset)
    result = await db.execute(q)
    return [ProfileOut.model_validate(p) for p in result.scalars().all()]


async def _semantic_search(
    query: str,
    tenant_id: uuid.UUID,
    limit: int,
    db: AsyncSession,
) -> List[ProfileOut]:
    from app.services.embedding_service import EmbeddingService
    embedding_svc = EmbeddingService()
    query_vec = await embedding_svc.embed(query)
    vec_str = "[" + ",".join(map(str, query_vec)) + "]"

    result = await db.execute(
        text(f"""
            SELECT p.*, 1 - (embedding <=> '{vec_str}'::vector) AS similarity
            FROM profiles p
            WHERE tenant_id = :tenant_id
              AND embedding IS NOT NULL
              AND parse_status = 'done'
            ORDER BY embedding <=> '{vec_str}'::vector
            LIMIT :limit
        """),
        {"tenant_id": str(tenant_id), "limit": limit},
    )
    rows = result.mappings().all()
    profiles = []
    for row in rows:
        p = await db.get(Profile, row["id"])
        if p:
            profiles.append(ProfileOut.model_validate(p))
    return profiles


@router.get("/{profile_id}", response_model=ProfileOut)
async def get_profile(
    profile_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    result = await db.execute(
        select(Profile).where(Profile.id == profile_id, Profile.tenant_id == current_user.tenant_id)
    )
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(404, "Profile not found")
    return ProfileOut.model_validate(profile)


@router.post("/{profile_id}/reparse", status_code=202)
async def reparse_profile(
    profile_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    result = await db.execute(
        select(Profile).where(Profile.id == profile_id, Profile.tenant_id == current_user.tenant_id)
    )
    profile = result.scalar_one_or_none()
    if not profile or not profile.file_path:
        raise HTTPException(404, "Profile or file not found")
    profile.parse_status = ParseStatus.pending
    await db.commit()
    parse_resume_task.delay(str(profile.id), profile.file_path)
    return {"status": "queued"}
