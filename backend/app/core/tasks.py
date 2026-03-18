"""
Celery Tasks
────────────
Async task queue for heavy operations:
  - parse_resume: extract + embed + health score
  - score_profile: score against specific JD
  - rescan_profile: re-score against all active JDs
  - ingest_from_email: pull resumes from mailbox
"""
import asyncio
import uuid
from celery import Celery
from celery.utils.log import get_task_logger
from app.core.config import settings

logger = get_task_logger(__name__)

celery_app = Celery(
    "magic_recruit",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
)


def run_async(coro):
    return asyncio.get_event_loop().run_until_complete(coro)


@celery_app.task(bind=True, max_retries=3, default_retry_delay=30)
def parse_resume_task(self, profile_id: str, file_path: str):
    """Parse resume file and update profile with structured data + embedding."""
    from app.core.database import AsyncSessionLocal
    from app.models.models import Profile, ParseStatus
    from app.services.resume_parser import ResumeParser
    from sqlalchemy import select

    async def _run():
        async with AsyncSessionLocal() as db:
            result = await db.execute(select(Profile).where(Profile.id == uuid.UUID(profile_id)))
            profile = result.scalar_one_or_none()
            if not profile:
                logger.error("Profile not found: %s", profile_id)
                return

            profile.parse_status = ParseStatus.processing
            await db.commit()

            try:
                parser = ResumeParser()
                data = await parser.parse(file_path)

                profile.full_name = data.get("full_name", profile.full_name)
                profile.email = data.get("email")
                profile.phone = data.get("phone")
                profile.location = data.get("location")
                profile.linkedin_url = data.get("linkedin_url")
                profile.current_title = data.get("current_title")
                profile.current_company = data.get("current_company")
                profile.notice_period_days = data.get("notice_period_days")
                profile.total_experience_months = data.get("total_experience_months", 0)
                profile.skills = data.get("skills", [])
                profile.employment_history = data.get("employment_history", [])
                profile.education = data.get("education", [])
                profile.projects = data.get("projects", [])
                profile.certifications = data.get("certifications", [])
                profile.health_score = data.get("health_score")
                profile.health_breakdown = data.get("health_breakdown")
                profile.embedding = data.get("embedding")
                profile.raw_text = data.get("raw_text")
                profile.parse_status = ParseStatus.done

                await db.commit()
                logger.info("Resume parsed successfully: %s", profile_id)

                # Trigger cross-JD scoring
                rescan_profile_task.delay(profile_id)

            except Exception as e:
                profile.parse_status = ParseStatus.failed
                profile.parse_error = str(e)
                await db.commit()
                logger.error("Resume parsing failed: %s — %s", profile_id, str(e))
                raise self.retry(exc=e)

    run_async(_run())


@celery_app.task(bind=True, max_retries=2)
def rescan_profile_task(self, profile_id: str):
    """Score a profile against all active JDs (cross-JD scan)."""
    from app.core.database import AsyncSessionLocal
    from app.models.models import Profile
    from app.services.scoring_service import ScoringService
    from sqlalchemy import select

    async def _run():
        async with AsyncSessionLocal() as db:
            result = await db.execute(select(Profile).where(Profile.id == uuid.UUID(profile_id)))
            profile = result.scalar_one_or_none()
            if not profile:
                return
            scorer = ScoringService(db)
            scores = await scorer.score_against_all_jobs(profile)
            logger.info("Cross-JD rescan complete: %s (%d jobs scored)", profile_id, len(scores))

    run_async(_run())


@celery_app.task
def ingest_email_resumes_task(user_id: str, tenant_id: str, provider: str):
    """Pull resumes from email (Outlook or Gmail) and create profile records."""
    from app.core.database import AsyncSessionLocal
    from app.models.models import User, Profile, IngestSource, ParseStatus
    from app.services.email_ingestion import MSGraphIngestion, GmailIngestion
    from app.services.storage_service import StorageService
    from sqlalchemy import select
    import uuid as _uuid

    async def _run():
        async with AsyncSessionLocal() as db:
            result = await db.execute(select(User).where(User.id == uuid.UUID(user_id)))
            user = result.scalar_one_or_none()
            if not user:
                return

            storage = StorageService()
            if provider == "microsoft":
                ingestion = MSGraphIngestion(user.ms_access_token)
                temp_files = await ingestion.ingest_to_temp_files()
            else:
                ingestion = GmailIngestion(user.google_access_token)
                message_ids = await ingestion.search_resume_emails()
                temp_files = []
                for mid in message_ids:
                    attachments = await ingestion.download_attachment(mid)
                    for att in attachments:
                        import tempfile
                        tmp = tempfile.NamedTemporaryFile(delete=False, suffix=att["ext"])
                        tmp.write(att["content"])
                        tmp.close()
                        temp_files.append(tmp.name)

            for temp_path in temp_files:
                file_path = await storage.save(temp_path, tenant_id)
                profile = Profile(
                    id=_uuid.uuid4(),
                    tenant_id=uuid.UUID(tenant_id),
                    full_name="Parsing...",
                    file_path=file_path,
                    ingest_source=IngestSource.email if provider != "onedrive" else IngestSource.onedrive,
                    parse_status=ParseStatus.pending,
                )
                db.add(profile)
                await db.commit()
                parse_resume_task.delay(str(profile.id), file_path)

    run_async(_run())
