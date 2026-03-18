from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Literal

from app.core.database import get_db
from app.core.auth import get_current_user
from app.models.models import User
from app.services.email_ingestion import MSGraphIngestion, GmailIngestion
from app.core.config import settings

router = APIRouter()


class IngestTrigger(BaseModel):
    provider: Literal["microsoft", "google"]
    folder: str = "inbox"
    subject_filter: str = "resume"


@router.post("/email")
async def trigger_email_ingest(
    payload: IngestTrigger,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Trigger async email ingestion for the current user's connected mailbox."""
    if payload.provider == "microsoft" and not current_user.ms_access_token:
        raise HTTPException(400, "Microsoft account not connected. Complete OAuth first.")
    if payload.provider == "google" and not current_user.google_access_token:
        raise HTTPException(400, "Google account not connected. Complete OAuth first.")

    from app.core.tasks import ingest_email_resumes_task
    ingest_email_resumes_task.delay(
        str(current_user.id),
        str(current_user.tenant_id),
        payload.provider,
    )
    return {"status": "queued", "provider": payload.provider}


@router.get("/ms/auth-url")
async def get_ms_auth_url(current_user: User = Depends(get_current_user)):
    """Get Microsoft OAuth authorization URL. Pass user.id as state."""
    url = MSGraphIngestion.get_auth_url(state=str(current_user.id))
    return {"auth_url": url}


@router.get("/google/auth-url")
async def get_google_auth_url(current_user: User = Depends(get_current_user)):
    """Get Google OAuth authorization URL."""
    url = GmailIngestion.get_auth_url()
    return {"auth_url": url}
