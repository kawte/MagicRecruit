# app/api/v1/endpoints/tenants.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.models import Tenant, User

router = APIRouter()


@router.get("/me")
async def get_my_tenant(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not current_user.tenant_id:
        return {
            "tenant_id": None,
            "role": current_user.role,
            "tenant_name": None,
            "tenant_logo": None,
            "plan": None,
        }
    result = await db.execute(
        select(Tenant).where(Tenant.id == current_user.tenant_id)
    )
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(404, "Tenant not found")
    return {
        "tenant_id": str(tenant.id),
        "role": current_user.role,
        "tenant_name": tenant.name,
        "tenant_logo": tenant.logo_url,
        "plan": tenant.plan.value if hasattr(tenant.plan, "value") else tenant.plan,
    }
