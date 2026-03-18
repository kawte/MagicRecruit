"""
SQLAlchemy models for Magic Recruit.
Uses pgvector for semantic embedding columns.
Row-Level Security enforced at PostgreSQL level per tenant.
"""
from __future__ import annotations
import uuid
from datetime import datetime, date
from typing import Optional, List
from sqlalchemy import (
    String, Text, Integer, Float, Boolean, Date, DateTime,
    ForeignKey, UniqueConstraint, Index, JSON
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB, ARRAY
from pgvector.sqlalchemy import Vector
from app.core.database import Base
import enum


# ─── Enums ───────────────────────────────────────────────
class TenantPlan(str, enum.Enum):
    free = "free"
    pro = "pro"
    enterprise = "enterprise"


class JobStatus(str, enum.Enum):
    draft = "draft"
    active = "active"
    paused = "paused"
    closed = "closed"


class WorkMode(str, enum.Enum):
    remote = "remote"
    hybrid = "hybrid"
    onsite = "onsite"


class ParseStatus(str, enum.Enum):
    pending = "pending"
    processing = "processing"
    done = "done"
    failed = "failed"


class IngestSource(str, enum.Enum):
    upload = "upload"
    email = "email"
    onedrive = "onedrive"
    gdrive = "gdrive"
    manual = "manual"


# ─── Tenant (Multitenant root) ────────────────────────────
class Tenant(Base):
    __tablename__ = "tenants"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    logo_url: Mapped[Optional[str]] = mapped_column(String(500))
    plan: Mapped[str] = mapped_column(String(20), default="free")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    settings: Mapped[dict] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    users: Mapped[List["User"]] = relationship(back_populates="tenant")
    jobs: Mapped[List["Job"]] = relationship(back_populates="tenant")
    profiles: Mapped[List["Profile"]] = relationship(back_populates="tenant")


# ─── User ────────────────────────────────────────────────
class UserRole(str, enum.Enum):
    super_admin = "super_admin"
    admin = "admin"
    recruiter = "recruiter"
    viewer = "viewer"


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("tenants.id"), nullable=True)
    email: Mapped[str] = mapped_column(String(320), nullable=False)
    full_name: Mapped[str] = mapped_column(String(200))
    hashed_password: Mapped[Optional[str]] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20), default="recruiter")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # OAuth tokens (encrypted at rest)
    ms_access_token: Mapped[Optional[str]] = mapped_column(Text)
    ms_refresh_token: Mapped[Optional[str]] = mapped_column(Text)
    google_access_token: Mapped[Optional[str]] = mapped_column(Text)
    google_refresh_token: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    tenant: Mapped["Tenant"] = relationship(back_populates="users")

    __table_args__ = (
        UniqueConstraint("tenant_id", "email", name="uq_user_tenant_email"),
    )


# ─── Job Description ─────────────────────────────────────
class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tenants.id"), nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    department: Mapped[Optional[str]] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, nullable=False)
    work_mode: Mapped[str] = mapped_column(String(20), default="remote")
    status: Mapped[str] = mapped_column(String(20), default="draft")
    location: Mapped[Optional[str]] = mapped_column(String(200))
    salary_min: Mapped[Optional[int]] = mapped_column(Integer)
    salary_max: Mapped[Optional[int]] = mapped_column(Integer)
    min_experience_years: Mapped[int] = mapped_column(Integer, default=0)
    start_date: Mapped[Optional[date]] = mapped_column(Date)
    end_date: Mapped[Optional[date]] = mapped_column(Date)

    # Skills stored as arrays for fast filtering
    required_skills: Mapped[List[str]] = mapped_column(ARRAY(String), default=list)
    nice_to_have_skills: Mapped[List[str]] = mapped_column(ARRAY(String), default=list)

    # Scoring weights (must sum to 100)
    weight_skills: Mapped[int] = mapped_column(Integer, default=40)
    weight_experience: Mapped[int] = mapped_column(Integer, default=30)
    weight_health: Mapped[int] = mapped_column(Integer, default=30)

    min_match_score: Mapped[int] = mapped_column(Integer, default=60)
    cross_jd_rescan: Mapped[bool] = mapped_column(Boolean, default=True)

    # JD embedding for semantic search
    embedding: Mapped[Optional[List[float]]] = mapped_column(Vector(384))

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    tenant: Mapped["Tenant"] = relationship(back_populates="jobs")
    scores: Mapped[List["ProfileScore"]] = relationship(back_populates="job")

    __table_args__ = (
        Index("ix_jobs_tenant_status", "tenant_id", "status"),
        Index("ix_jobs_embedding", "embedding", postgresql_using="ivfflat",
              postgresql_with={"lists": 100}, postgresql_ops={"embedding": "vector_cosine_ops"}),
    )


# ─── Profile (Candidate) ─────────────────────────────────
class Profile(Base):
    __tablename__ = "profiles"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tenants.id"), nullable=False)

    # Identity
    full_name: Mapped[str] = mapped_column(String(200))
    email: Mapped[Optional[str]] = mapped_column(String(320))
    phone: Mapped[Optional[str]] = mapped_column(String(30))
    location: Mapped[Optional[str]] = mapped_column(String(200))
    linkedin_url: Mapped[Optional[str]] = mapped_column(String(500))

    # Parsed resume data (structured)
    total_experience_months: Mapped[int] = mapped_column(Integer, default=0)
    current_title: Mapped[Optional[str]] = mapped_column(String(200))
    current_company: Mapped[Optional[str]] = mapped_column(String(200))
    notice_period_days: Mapped[Optional[int]] = mapped_column(Integer)

    # Skills extracted by NLP
    skills: Mapped[List[str]] = mapped_column(ARRAY(String), default=list)

    # Employment history (JSONB for flexibility)
    employment_history: Mapped[list] = mapped_column(JSONB, default=list)
    # [{company, title, start, end, description, company_tier, tenure_months}]

    education: Mapped[list] = mapped_column(JSONB, default=list)
    projects: Mapped[list] = mapped_column(JSONB, default=list)
    certifications: Mapped[List[str]] = mapped_column(ARRAY(String), default=list)

    # Raw resume text (for re-parsing)
    raw_text: Mapped[Optional[str]] = mapped_column(Text)
    file_path: Mapped[Optional[str]] = mapped_column(String(500))
    file_name: Mapped[Optional[str]] = mapped_column(String(200))
    ingest_source: Mapped[str] = mapped_column(String(20), default="upload")
    parse_status: Mapped[str] = mapped_column(String(20), default="pending")
    parse_error: Mapped[Optional[str]] = mapped_column(Text)

    # Employment health score (cached, recomputed on re-parse)
    health_score: Mapped[Optional[float]] = mapped_column(Float)
    health_breakdown: Mapped[Optional[dict]] = mapped_column(JSONB)
    # {stability: 80, company_tier: 75, project_depth: 70, trajectory: 65}

    # Semantic embedding of full profile text
    embedding: Mapped[Optional[List[float]]] = mapped_column(Vector(384))

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    tenant: Mapped["Tenant"] = relationship(back_populates="profiles")
    scores: Mapped[List["ProfileScore"]] = relationship(back_populates="profile")

    __table_args__ = (
        Index("ix_profiles_tenant", "tenant_id"),
        Index("ix_profiles_skills", "skills", postgresql_using="gin"),
        Index("ix_profiles_embedding", "embedding", postgresql_using="ivfflat",
              postgresql_with={"lists": 100}, postgresql_ops={"embedding": "vector_cosine_ops"}),
    )


# ─── Profile ↔ Job Score ─────────────────────────────────
class ProfileScore(Base):
    """
    Cached score for a (profile, job) pair.
    One profile scanned once → scored against many JDs.
    """
    __tablename__ = "profile_scores"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id"), nullable=False)
    job_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("jobs.id"), nullable=False)

    # Composite score
    total_score: Mapped[float] = mapped_column(Float, nullable=False)

    # Sub-scores
    skills_score: Mapped[float] = mapped_column(Float)
    experience_score: Mapped[float] = mapped_column(Float)
    health_score: Mapped[float] = mapped_column(Float)
    semantic_score: Mapped[float] = mapped_column(Float)  # pgvector cosine similarity

    # Matched / missing skills
    matched_skills: Mapped[List[str]] = mapped_column(ARRAY(String), default=list)
    missing_skills: Mapped[List[str]] = mapped_column(ARRAY(String), default=list)
    partial_skills: Mapped[List[str]] = mapped_column(ARRAY(String), default=list)

    # AI-generated synopsis (cached)
    synopsis: Mapped[Optional[str]] = mapped_column(Text)
    synopsis_tags: Mapped[Optional[list]] = mapped_column(JSONB)
    # [{label: "Strong tenure", type: "strength"}, ...]

    scored_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    validated: Mapped[bool] = mapped_column(Boolean, default=False)

    profile: Mapped["Profile"] = relationship(back_populates="scores")
    job: Mapped["Job"] = relationship(back_populates="scores")

    __table_args__ = (
        UniqueConstraint("profile_id", "job_id", name="uq_profile_job_score"),
        Index("ix_scores_job_total", "job_id", "total_score"),
    )
