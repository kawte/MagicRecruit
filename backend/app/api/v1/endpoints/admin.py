"""
Super Admin endpoints — tenant & user management.
Only accessible by users with role=super_admin.
"""
from __future__ import annotations
import uuid
import os
import shutil
from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel, EmailStr
import bcrypt

from app.core.database import get_db
from app.core.auth import require_super_admin
from app.core.config import settings
from app.models.models import Tenant, User, UserRole, TenantPlan

router = APIRouter()


class _PwdCtx:
    @staticmethod
    def hash(password: str) -> str:
        return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    @staticmethod
    def verify(password: str, hashed: str) -> bool:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


pwd_ctx = _PwdCtx()

LOGO_STORAGE_DIR = os.path.join(
    getattr(settings, "RESUME_STORAGE_PATH", "/app/storage/resumes"),
    "..", "logos",
)


# ─── Schemas ─────────────────────────────────────────────
class TenantCreateRequest(BaseModel):
    name: str
    plan: TenantPlan = TenantPlan.free
    admin_email: EmailStr
    admin_password: str
    admin_full_name: str


class TenantUpdateRequest(BaseModel):
    name: Optional[str] = None
    plan: Optional[TenantPlan] = None
    is_active: Optional[bool] = None


class TenantUserCreateRequest(BaseModel):
    email: EmailStr
    full_name: str
    password: str
    role: UserRole = UserRole.recruiter


class TenantOut(BaseModel):
    id: str
    name: str
    slug: str
    logo_url: Optional[str] = None
    plan: str
    is_active: bool
    user_count: int = 0
    created_at: datetime

    class Config:
        from_attributes = True


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ─── List all tenants ────────────────────────────────────
@router.get("/tenants", response_model=List[TenantOut])
async def list_tenants(
    current_user: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(
            Tenant,
            func.count(User.id).label("user_count"),
        )
        .outerjoin(User, (User.tenant_id == Tenant.id) & (User.role != "super_admin"))
        .group_by(Tenant.id)
        .order_by(Tenant.created_at.desc())
    )
    rows = result.all()
    return [
        TenantOut(
            id=str(t.id),
            name=t.name,
            slug=t.slug,
            logo_url=t.logo_url,
            plan=t.plan.value if hasattr(t.plan, "value") else t.plan,
            is_active=t.is_active,
            user_count=count,
            created_at=t.created_at,
        )
        for t, count in rows
    ]


# ─── Get single tenant ──────────────────────────────────
@router.get("/tenants/{tenant_id}", response_model=TenantOut)
async def get_tenant(
    tenant_id: str,
    current_user: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Tenant).where(Tenant.id == uuid.UUID(tenant_id))
    )
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(404, "Tenant not found")

    user_count_res = await db.execute(
        select(func.count(User.id)).where(
            User.tenant_id == tenant.id, User.role != "super_admin"
        )
    )
    user_count = user_count_res.scalar() or 0

    return TenantOut(
        id=str(tenant.id),
        name=tenant.name,
        slug=tenant.slug,
        logo_url=tenant.logo_url,
        plan=tenant.plan.value if hasattr(tenant.plan, "value") else tenant.plan,
        is_active=tenant.is_active,
        user_count=user_count,
        created_at=tenant.created_at,
    )


# ─── Create tenant + admin user ─────────────────────────
@router.post("/tenants", response_model=TenantOut, status_code=201)
async def create_tenant(
    payload: TenantCreateRequest,
    current_user: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    # Check email not taken
    existing = await db.execute(select(User).where(User.email == payload.admin_email))
    if existing.scalar_one_or_none():
        raise HTTPException(400, "Admin email already registered")

    slug = payload.name.lower().replace(" ", "-")[:50]
    slug_check = await db.execute(select(Tenant).where(Tenant.slug == slug))
    if slug_check.scalar_one_or_none():
        slug = f"{slug}-{str(uuid.uuid4())[:6]}"

    tenant = Tenant(
        id=uuid.uuid4(),
        name=payload.name,
        slug=slug,
        plan=payload.plan,
    )
    db.add(tenant)
    await db.flush()

    admin_user = User(
        id=uuid.uuid4(),
        tenant_id=tenant.id,
        email=payload.admin_email,
        full_name=payload.admin_full_name,
        hashed_password=pwd_ctx.hash(payload.admin_password),
        role=UserRole.admin,
    )
    db.add(admin_user)
    await db.commit()

    return TenantOut(
        id=str(tenant.id),
        name=tenant.name,
        slug=tenant.slug,
        logo_url=tenant.logo_url,
        plan=tenant.plan.value,
        is_active=tenant.is_active,
        user_count=1,
        created_at=tenant.created_at,
    )


# ─── Update tenant ──────────────────────────────────────
@router.patch("/tenants/{tenant_id}", response_model=TenantOut)
async def update_tenant(
    tenant_id: str,
    payload: TenantUpdateRequest,
    current_user: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Tenant).where(Tenant.id == uuid.UUID(tenant_id))
    )
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(404, "Tenant not found")

    if payload.name is not None:
        tenant.name = payload.name
    if payload.plan is not None:
        tenant.plan = payload.plan
    if payload.is_active is not None:
        tenant.is_active = payload.is_active

    await db.commit()
    await db.refresh(tenant)

    user_count_res = await db.execute(
        select(func.count(User.id)).where(
            User.tenant_id == tenant.id, User.role != "super_admin"
        )
    )

    return TenantOut(
        id=str(tenant.id),
        name=tenant.name,
        slug=tenant.slug,
        logo_url=tenant.logo_url,
        plan=tenant.plan.value if hasattr(tenant.plan, "value") else tenant.plan,
        is_active=tenant.is_active,
        user_count=user_count_res.scalar() or 0,
        created_at=tenant.created_at,
    )


# ─── Upload tenant logo ─────────────────────────────────
@router.post("/tenants/{tenant_id}/logo")
async def upload_tenant_logo(
    tenant_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Tenant).where(Tenant.id == uuid.UUID(tenant_id))
    )
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(404, "Tenant not found")

    if file.content_type not in ("image/png", "image/jpeg", "image/svg+xml", "image/webp"):
        raise HTTPException(400, "Logo must be PNG, JPEG, SVG, or WebP")

    ext = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "png"
    filename = f"{tenant.slug}.{ext}"
    logo_dir = os.path.abspath(LOGO_STORAGE_DIR)
    os.makedirs(logo_dir, exist_ok=True)
    filepath = os.path.join(logo_dir, filename)

    with open(filepath, "wb") as f:
        shutil.copyfileobj(file.file, f)

    tenant.logo_url = f"/api/v1/admin/logos/{filename}"
    await db.commit()

    return {"logo_url": tenant.logo_url}


# ─── Serve logo file ────────────────────────────────────
@router.get("/logos/{filename}")
async def serve_logo(filename: str):
    from fastapi.responses import FileResponse

    logo_dir = os.path.abspath(LOGO_STORAGE_DIR)
    filepath = os.path.join(logo_dir, filename)
    if not os.path.isfile(filepath):
        raise HTTPException(404, "Logo not found")
    return FileResponse(filepath)


# ─── List users for a tenant ────────────────────────────
@router.get("/tenants/{tenant_id}/users", response_model=List[UserOut])
async def list_tenant_users(
    tenant_id: str,
    current_user: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(User)
        .where(User.tenant_id == uuid.UUID(tenant_id), User.role != "super_admin")
        .order_by(User.created_at.desc())
    )
    users = result.scalars().all()
    return [
        UserOut(
            id=str(u.id),
            email=u.email,
            full_name=u.full_name,
            role=u.role.value if hasattr(u.role, "value") else u.role,
            is_active=u.is_active,
            created_at=u.created_at,
        )
        for u in users
    ]


# ─── Create user for a tenant ───────────────────────────
@router.post("/tenants/{tenant_id}/users", response_model=UserOut, status_code=201)
async def create_tenant_user(
    tenant_id: str,
    payload: TenantUserCreateRequest,
    current_user: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    # Verify tenant exists
    tenant_res = await db.execute(
        select(Tenant).where(Tenant.id == uuid.UUID(tenant_id))
    )
    if not tenant_res.scalar_one_or_none():
        raise HTTPException(404, "Tenant not found")

    if payload.role == UserRole.super_admin:
        raise HTTPException(400, "Cannot create super_admin users via this endpoint")

    # Check email not taken in this tenant
    existing = await db.execute(
        select(User).where(
            User.tenant_id == uuid.UUID(tenant_id),
            User.email == payload.email,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(400, "Email already exists in this tenant")

    user = User(
        id=uuid.uuid4(),
        tenant_id=uuid.UUID(tenant_id),
        email=payload.email,
        full_name=payload.full_name,
        hashed_password=pwd_ctx.hash(payload.password),
        role=payload.role,
    )
    db.add(user)
    await db.commit()

    return UserOut(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        role=user.role.value if hasattr(user.role, "value") else user.role,
        is_active=user.is_active,
        created_at=user.created_at,
    )


# ─── Toggle user active status ──────────────────────────
@router.patch("/users/{user_id}/toggle")
async def toggle_user_active(
    user_id: str,
    current_user: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(User).where(User.id == uuid.UUID(user_id))
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, "User not found")
    if user.role == UserRole.super_admin:
        raise HTTPException(400, "Cannot modify super admin")

    user.is_active = not user.is_active
    await db.commit()
    return {"id": str(user.id), "is_active": user.is_active}
