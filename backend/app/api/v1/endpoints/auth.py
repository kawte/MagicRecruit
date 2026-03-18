from __future__ import annotations
import uuid
from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, EmailStr
from jose import jwt
import bcrypt

from app.core.database import get_db
from app.core.config import settings
from app.models.models import User, Tenant, UserRole, TenantPlan

router = APIRouter()


class _PwdCtx:
    @staticmethod
    def hash(password: str) -> str:
        return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    @staticmethod
    def verify(password: str, hashed: str) -> bool:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


pwd_ctx = _PwdCtx()


# ─── Schemas ─────────────────────────────────────────────
class RegisterRequest(BaseModel):
    tenant_name: str
    email: EmailStr
    password: str
    full_name: str


class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user_id: str
    tenant_id: Optional[str] = None
    role: UserRole
    tenant_name: Optional[str] = None
    tenant_logo: Optional[str] = None


def create_token(data: dict, expires_delta: timedelta) -> str:
    to_encode = {**data, "exp": datetime.utcnow() + expires_delta}
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


# ─── Register (creates tenant + admin user) ───────────────
@router.post("/register", response_model=LoginResponse, status_code=201)
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)):
    # Check email not taken globally
    existing = await db.execute(select(User).where(User.email == payload.email))
    if existing.scalar_one_or_none():
        raise HTTPException(400, "Email already registered")

    slug = payload.tenant_name.lower().replace(" ", "-")[:50]
    # Ensure slug unique
    slug_check = await db.execute(select(Tenant).where(Tenant.slug == slug))
    if slug_check.scalar_one_or_none():
        slug = f"{slug}-{str(uuid.uuid4())[:6]}"

    tenant = Tenant(id=uuid.uuid4(), name=payload.tenant_name, slug=slug, plan=TenantPlan.free)
    db.add(tenant)
    await db.flush()

    user = User(
        id=uuid.uuid4(),
        tenant_id=tenant.id,
        email=payload.email,
        full_name=payload.full_name,
        hashed_password=pwd_ctx.hash(payload.password),
        role=UserRole.admin,
    )
    db.add(user)
    await db.commit()

    access = create_token(
        {"sub": str(user.id), "tenant": str(tenant.id), "role": user.role},
        timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    refresh = create_token(
        {"sub": str(user.id), "tenant": str(tenant.id), "type": "refresh"},
        timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    return LoginResponse(
        access_token=access, refresh_token=refresh,
        user_id=str(user.id), tenant_id=str(tenant.id), role=user.role,
        tenant_name=tenant.name, tenant_logo=tenant.logo_url,
    )


# ─── Login ────────────────────────────────────────────────
@router.post("/login", response_model=LoginResponse)
async def login(form: OAuth2PasswordRequestForm = Depends(), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == form.username))
    user = result.scalar_one_or_none()
    if not user or not user.hashed_password or not pwd_ctx.verify(form.password, user.hashed_password):
        raise HTTPException(401, "Invalid credentials")
    if not user.is_active:
        raise HTTPException(403, "Account disabled")

    tenant_id_str = str(user.tenant_id) if user.tenant_id else None
    access = create_token(
        {"sub": str(user.id), "tenant": tenant_id_str, "role": user.role},
        timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    refresh = create_token(
        {"sub": str(user.id), "tenant": tenant_id_str, "type": "refresh"},
        timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )

    # Fetch tenant details for response
    tenant_name = None
    tenant_logo = None
    if user.tenant_id:
        tenant_res = await db.execute(select(Tenant).where(Tenant.id == user.tenant_id))
        tenant = tenant_res.scalar_one_or_none()
        if tenant:
            tenant_name = tenant.name
            tenant_logo = tenant.logo_url

    return LoginResponse(
        access_token=access, refresh_token=refresh,
        user_id=str(user.id), tenant_id=tenant_id_str, role=user.role,
        tenant_name=tenant_name, tenant_logo=tenant_logo,
    )


# ─── Bootstrap super admin (first-time setup) ────────────
class BootstrapRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str


@router.post("/bootstrap-super-admin", response_model=LoginResponse, status_code=201)
async def bootstrap_super_admin(payload: BootstrapRequest, db: AsyncSession = Depends(get_db)):
    """One-time endpoint to create the platform super admin. Fails if one already exists."""
    existing = await db.execute(
        select(User).where(User.role == UserRole.super_admin)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(400, "Super admin already exists")

    user = User(
        id=uuid.uuid4(),
        tenant_id=None,
        email=payload.email,
        full_name=payload.full_name,
        hashed_password=pwd_ctx.hash(payload.password),
        role=UserRole.super_admin,
    )
    db.add(user)
    await db.commit()

    access = create_token(
        {"sub": str(user.id), "tenant": None, "role": user.role},
        timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    refresh = create_token(
        {"sub": str(user.id), "tenant": None, "type": "refresh"},
        timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    return LoginResponse(
        access_token=access, refresh_token=refresh,
        user_id=str(user.id), tenant_id=None, role=user.role,
    )


# ─── Microsoft OAuth callback ────────────────────────────
@router.get("/ms/callback")
async def ms_callback(code: str, state: str, db: AsyncSession = Depends(get_db)):
    from app.services.email_ingestion import MSGraphIngestion
    token_data = await MSGraphIngestion.exchange_code(code)
    # Store tokens against user (state = user_id)
    result = await db.execute(select(User).where(User.id == uuid.UUID(state)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, "User not found")
    user.ms_access_token = token_data.get("access_token")
    user.ms_refresh_token = token_data.get("refresh_token")
    await db.commit()
    return {"status": "connected", "provider": "microsoft"}


# ─── Google OAuth callback ────────────────────────────────
@router.get("/google/callback")
async def google_callback(code: str, state: str, db: AsyncSession = Depends(get_db)):
    # Exchange code for token
    import httpx
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            },
        )
        token_data = resp.json()

    result = await db.execute(select(User).where(User.id == uuid.UUID(state)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, "User not found")
    user.google_access_token = token_data.get("access_token")
    user.google_refresh_token = token_data.get("refresh_token")
    await db.commit()
    return {"status": "connected", "provider": "google"}
