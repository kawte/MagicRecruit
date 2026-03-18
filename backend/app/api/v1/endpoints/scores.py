from __future__ import annotations
import uuid
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from datetime import datetime

from app.core.database import get_db
from app.models.models import ProfileScore, Profile, Job
from app.core.auth import get_current_user
from app.services.scoring_service import ScoringService

router = APIRouter()


class ScoreOut(BaseModel):
    id: uuid.UUID
    profile_id: uuid.UUID
    job_id: uuid.UUID
    total_score: float
    skills_score: float
    experience_score: float
    health_score: float
    semantic_score: float
    matched_skills: List[str]
    missing_skills: List[str]
    partial_skills: List[str]
    synopsis: Optional[str]
    synopsis_tags: Optional[list]
    scored_at: datetime

    model_config = {"from_attributes": True}


@router.get("/job/{job_id}", response_model=List[ScoreOut])
async def scores_for_job(
    job_id: uuid.UUID,
    min_score: float = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    result = await db.execute(
        select(ProfileScore)
        .join(ProfileScore.job)
        .where(
            ProfileScore.job_id == job_id,
            Job.tenant_id == current_user.tenant_id,
            ProfileScore.total_score >= min_score,
        )
        .order_by(ProfileScore.total_score.desc())
        .limit(limit)
    )
    return [ScoreOut.model_validate(s) for s in result.scalars().all()]


@router.get("/profile/{profile_id}", response_model=List[ScoreOut])
async def scores_for_profile(
    profile_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Get all JD scores for a single profile (cross-JD view)."""
    result = await db.execute(
        select(ProfileScore)
        .join(ProfileScore.profile)
        .where(
            ProfileScore.profile_id == profile_id,
            Profile.tenant_id == current_user.tenant_id,
        )
        .order_by(ProfileScore.total_score.desc())
    )
    return [ScoreOut.model_validate(s) for s in result.scalars().all()]


@router.post("/trigger/{profile_id}/{job_id}", response_model=ScoreOut)
async def trigger_score(
    profile_id: uuid.UUID,
    job_id: uuid.UUID,
    run_synopsis: bool = True,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Manually trigger scoring for a profile+job pair."""
    profile_result = await db.execute(
        select(Profile).where(Profile.id == profile_id, Profile.tenant_id == current_user.tenant_id)
    )
    profile = profile_result.scalar_one_or_none()
    if not profile:
        raise HTTPException(404, "Profile not found")

    job_result = await db.execute(
        select(Job).where(Job.id == job_id, Job.tenant_id == current_user.tenant_id)
    )
    job = job_result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")

    scorer = ScoringService(db)
    score = await scorer.score(profile, job, run_llm_synopsis=run_synopsis)
    return ScoreOut.model_validate(score)


@router.post("/rescan/{profile_id}")
async def rescan_profile(
    profile_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Rescan a profile against all active JDs."""
    from app.core.tasks import rescan_profile_task
    result = await db.execute(
        select(Profile).where(Profile.id == profile_id, Profile.tenant_id == current_user.tenant_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(404, "Profile not found")
    rescan_profile_task.delay(str(profile_id))
    return {"status": "queued", "profile_id": str(profile_id)}
