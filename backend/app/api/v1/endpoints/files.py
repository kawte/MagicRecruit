from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import os

from app.core.database import get_db
from app.core.auth import get_current_user
from app.models.models import Profile
from app.core.config import settings

router = APIRouter()


@router.get("/{filename}")
async def serve_file(
    filename: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Serve a resume file. Only accessible to users within same tenant."""
    # Verify tenant owns this file
    result = await db.execute(
        select(Profile).where(
            Profile.tenant_id == current_user.tenant_id,
            Profile.file_name == filename,
        )
    )
    profile = result.scalar_one_or_none()
    if not profile or not profile.file_path:
        raise HTTPException(404, "File not found")

    if not os.path.exists(profile.file_path):
        raise HTTPException(404, "File not on disk")

    return FileResponse(
        profile.file_path,
        filename=filename,
        media_type="application/octet-stream",
    )
