from __future__ import annotations
import uuid
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel, Field
from datetime import date

from app.core.database import get_db
from app.models.models import Job, JobStatus, WorkMode, ProfileScore
from app.services.embedding_service import EmbeddingService
from app.core.auth import get_current_user

router = APIRouter()


# ─── Schemas ─────────────────────────────────────────────
class JobCreate(BaseModel):
    title: str
    department: Optional[str] = None
    description: str
    work_mode: WorkMode = WorkMode.remote
    location: Optional[str] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    min_experience_years: int = 0
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    required_skills: List[str] = []
    nice_to_have_skills: List[str] = []
    weight_skills: int = Field(40, ge=0, le=100)
    weight_experience: int = Field(30, ge=0, le=100)
    weight_health: int = Field(30, ge=0, le=100)
    min_match_score: int = Field(60, ge=0, le=100)
    cross_jd_rescan: bool = True


class JobUpdate(JobCreate):
    status: Optional[JobStatus] = None


class JobOut(BaseModel):
    id: uuid.UUID
    title: str
    department: Optional[str]
    status: JobStatus
    work_mode: WorkMode
    required_skills: List[str]
    nice_to_have_skills: List[str]
    start_date: Optional[date]
    end_date: Optional[date]
    min_experience_years: int
    salary_min: Optional[int]
    salary_max: Optional[int]
    weight_skills: int
    weight_experience: int
    weight_health: int
    min_match_score: int
    cross_jd_rescan: bool
    match_count: int = 0

    model_config = {"from_attributes": True}


# ─── Endpoints ───────────────────────────────────────────
@router.get("/", response_model=List[JobOut])
async def list_jobs(
    status: Optional[JobStatus] = None,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    q = select(Job).where(Job.tenant_id == current_user.tenant_id)
    if status:
        q = q.where(Job.status == status)
    q = q.order_by(Job.created_at.desc())
    result = await db.execute(q)
    jobs = result.scalars().all()

    # Attach match counts
    out = []
    for job in jobs:
        count_result = await db.execute(
            select(func.count()).where(
                ProfileScore.job_id == job.id,
                ProfileScore.total_score >= job.min_match_score,
            )
        )
        match_count = count_result.scalar() or 0
        d = JobOut.model_validate(job)
        d.match_count = match_count
        out.append(d)
    return out


@router.post("/", response_model=JobOut, status_code=201)
async def create_job(
    payload: JobCreate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if payload.weight_skills + payload.weight_experience + payload.weight_health != 100:
        raise HTTPException(400, "Scoring weights must sum to 100")

    # Generate JD embedding for semantic search
    embedding_svc = EmbeddingService()
    jd_text = f"{payload.title} {payload.description} {' '.join(payload.required_skills)}"
    embedding = await embedding_svc.embed(jd_text)

    job = Job(
        id=uuid.uuid4(),
        tenant_id=current_user.tenant_id,
        created_by=current_user.id,
        embedding=embedding,
        status="active",
        **payload.model_dump(),
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return JobOut.model_validate(job)


@router.patch("/{job_id}", response_model=JobOut)
async def update_job(
    job_id: uuid.UUID,
    payload: JobUpdate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    result = await db.execute(
        select(Job).where(Job.id == job_id, Job.tenant_id == current_user.tenant_id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(job, field, val)

    # Re-embed if description or skills changed
    embedding_svc = EmbeddingService()
    jd_text = f"{job.title} {job.description} {' '.join(job.required_skills)}"
    job.embedding = await embedding_svc.embed(jd_text)

    await db.commit()
    await db.refresh(job)
    return JobOut.model_validate(job)


@router.delete("/{job_id}", status_code=204)
async def delete_job(
    job_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    result = await db.execute(
        select(Job).where(Job.id == job_id, Job.tenant_id == current_user.tenant_id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")
    await db.delete(job)
    await db.commit()
