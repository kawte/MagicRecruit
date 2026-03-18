"""
AI Scoring Service
──────────────────
Dual-pass scoring:
  Pass 1: Deterministic (skill overlap, experience, health) — instant, free
  Pass 2: LLM validation + synopsis generation — ~₹0.05/score with Haiku

Cross-JD: Parse once, score against all active JDs from cached embedding.
pgvector cosine similarity used as a semantic score component.
"""
from __future__ import annotations
import uuid
from typing import List, Optional, Tuple
import structlog
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.models import Profile, Job, ProfileScore
from app.services.llm_service import LLMService
from app.services.embedding_service import EmbeddingService

logger = structlog.get_logger()


class ScoringService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.llm = LLMService()
        self.embedding_svc = EmbeddingService()

    # ── Score a single profile against a single JD ───────
    async def score(
        self,
        profile: Profile,
        job: Job,
        run_llm_synopsis: bool = True,
    ) -> ProfileScore:
        # Pass 1: deterministic
        skills_score, matched, missing, partial = self._score_skills(profile, job)
        exp_score = self._score_experience(profile, job)
        health_score = profile.health_score or 50.0
        semantic_score = await self._score_semantic(profile, job)

        # Weighted total
        total = (
            skills_score * (job.weight_skills / 100) +
            exp_score * (job.weight_experience / 100) +
            health_score * (job.weight_health / 100)
        )
        # Semantic acts as a soft modifier ±5
        total = min(100, max(0, total + (semantic_score - 50) * 0.1))

        synopsis = None
        synopsis_tags = None

        # Pass 2: LLM synopsis (only for high-value matches)
        if run_llm_synopsis and total >= job.min_match_score:
            synopsis, synopsis_tags = await self._generate_synopsis(profile, job, total, matched, missing)

        # Upsert score record
        existing = await self.db.execute(
            select(ProfileScore).where(
                ProfileScore.profile_id == profile.id,
                ProfileScore.job_id == job.id,
            )
        )
        score_obj = existing.scalar_one_or_none()

        if score_obj:
            score_obj.total_score = round(total, 1)
            score_obj.skills_score = round(skills_score, 1)
            score_obj.experience_score = round(exp_score, 1)
            score_obj.health_score = round(health_score, 1)
            score_obj.semantic_score = round(semantic_score, 1)
            score_obj.matched_skills = matched
            score_obj.missing_skills = missing
            score_obj.partial_skills = partial
            if synopsis:
                score_obj.synopsis = synopsis
                score_obj.synopsis_tags = synopsis_tags
        else:
            score_obj = ProfileScore(
                id=uuid.uuid4(),
                profile_id=profile.id,
                job_id=job.id,
                total_score=round(total, 1),
                skills_score=round(skills_score, 1),
                experience_score=round(exp_score, 1),
                health_score=round(health_score, 1),
                semantic_score=round(semantic_score, 1),
                matched_skills=matched,
                missing_skills=missing,
                partial_skills=partial,
                synopsis=synopsis,
                synopsis_tags=synopsis_tags,
            )
            self.db.add(score_obj)

        await self.db.commit()
        await self.db.refresh(score_obj)
        return score_obj

    # ── Cross-JD: score profile against all active JDs ───
    async def score_against_all_jobs(self, profile: Profile) -> List[ProfileScore]:
        jobs_result = await self.db.execute(
            select(Job).where(
                Job.tenant_id == profile.tenant_id,
                Job.status == "active",
                Job.cross_jd_rescan == True,
            )
        )
        jobs = jobs_result.scalars().all()
        scores = []
        for job in jobs:
            try:
                score = await self.score(profile, job, run_llm_synopsis=False)
                scores.append(score)
            except Exception as e:
                logger.error("Scoring failed", profile_id=str(profile.id), job_id=str(job.id), error=str(e))
        return scores

    # ── Pass 1: Skill scoring ────────────────────────────
    def _score_skills(self, profile: Profile, job: Job) -> Tuple[float, list, list, list]:
        profile_skills = {s.lower().strip() for s in (profile.skills or [])}
        required = [s.lower().strip() for s in (job.required_skills or [])]
        nice = [s.lower().strip() for s in (job.nice_to_have_skills or [])]

        if not required:
            return 70.0, [], [], []

        matched = []
        partial = []
        missing = []

        for skill in required:
            if skill in profile_skills:
                matched.append(skill)
            elif any(skill in ps or ps in skill for ps in profile_skills):
                partial.append(skill)
            else:
                missing.append(skill)

        # Score: full match=1, partial=0.5
        score = (len(matched) + len(partial) * 0.5) / len(required) * 100

        # Bonus for nice-to-have
        nice_hit = sum(1 for s in nice if s in profile_skills)
        if nice:
            score = min(100, score + (nice_hit / len(nice)) * 10)

        return round(score, 1), matched, missing, partial

    # ── Pass 1: Experience scoring ───────────────────────
    def _score_experience(self, profile: Profile, job: Job) -> float:
        exp_years = (profile.total_experience_months or 0) / 12
        required = job.min_experience_years or 0
        if required == 0:
            return 80.0
        ratio = exp_years / required
        if ratio >= 1.5:
            return 100.0
        elif ratio >= 1.0:
            return 85.0 + (ratio - 1.0) * 30
        elif ratio >= 0.7:
            return 60.0 + (ratio - 0.7) / 0.3 * 25
        else:
            return max(20, ratio / 0.7 * 60)

    # ── Pass 1: Semantic similarity (pgvector) ───────────
    async def _score_semantic(self, profile: Profile, job: Job) -> float:
        if profile.embedding is None or job.embedding is None:
            return 50.0
        # Cosine similarity via pgvector operator
        result = await self.db.execute(
            text("""
                SELECT 1 - (
                    (SELECT embedding FROM profiles WHERE id = :pid)
                    <=>
                    (SELECT embedding FROM jobs WHERE id = :jid)
                ) AS cosine_sim
            """),
            {"pid": str(profile.id), "jid": str(job.id)},
        )
        row = result.fetchone()
        if row and row[0] is not None:
            return round(float(row[0]) * 100, 1)
        return 50.0

    # ── Pass 2: LLM Synopsis ─────────────────────────────
    async def _generate_synopsis(
        self,
        profile: Profile,
        job: Job,
        score: float,
        matched: list,
        missing: list,
    ) -> Tuple[Optional[str], Optional[list]]:
        system = """You are a senior technical recruiter AI. Write a 3-sentence candidate synopsis.
Return JSON only:
{
  "synopsis": "3-sentence paragraph",
  "tags": [{"label": "short label", "type": "strength|concern|neutral"}]
}
Max 4 tags. Focus on concrete evidence from the profile."""

        user = f"""Candidate: {profile.full_name}
Experience: {(profile.total_experience_months or 0) // 12} years
Current: {profile.current_title} at {profile.current_company}
Skills matched: {', '.join(matched[:6])}
Skills missing: {', '.join(missing[:4])}
Health score: {profile.health_score}/100
Employment: {[f"{r.get('title')} @ {r.get('company')} ({r.get('tenure_months',0)//12}yr)" for r in (profile.employment_history or [])[:3]]}

Job: {job.title} — requires {job.min_experience_years}+ years, skills: {', '.join(job.required_skills[:6])}
Match score: {score}/100"""

        try:
            raw = await self.llm.complete(system=system, user=user)
            import json, re
            data = json.loads(raw)
            return data.get("synopsis"), data.get("tags", [])
        except Exception as e:
            logger.warning("Synopsis generation failed", error=str(e))
            return None, None
