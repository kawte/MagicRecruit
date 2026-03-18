"""Initial schema — all tables with pgvector

Revision ID: 0001_initial
Revises:
Create Date: 2025-01-01
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB, ARRAY
from pgvector.sqlalchemy import Vector

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.execute("CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\"")

    # tenants
    op.create_table("tenants",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("slug", sa.String(100), unique=True, nullable=False),
        sa.Column("plan", sa.String(20), nullable=False, server_default="free"),
        sa.Column("is_active", sa.Boolean(), server_default="true"),
        sa.Column("settings", JSONB, server_default="{}"),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
    )

    # users
    op.create_table("users",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id"), nullable=False),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("full_name", sa.String(200)),
        sa.Column("hashed_password", sa.String(200)),
        sa.Column("role", sa.String(20), server_default="recruiter"),
        sa.Column("is_active", sa.Boolean(), server_default="true"),
        sa.Column("ms_access_token", sa.Text()),
        sa.Column("ms_refresh_token", sa.Text()),
        sa.Column("google_access_token", sa.Text()),
        sa.Column("google_refresh_token", sa.Text()),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.UniqueConstraint("tenant_id", "email", name="uq_user_tenant_email"),
    )

    # jobs
    op.create_table("jobs",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id"), nullable=False),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id")),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("department", sa.String(100)),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("work_mode", sa.String(20), server_default="remote"),
        sa.Column("status", sa.String(20), server_default="draft"),
        sa.Column("location", sa.String(200)),
        sa.Column("salary_min", sa.Integer()),
        sa.Column("salary_max", sa.Integer()),
        sa.Column("min_experience_years", sa.Integer(), server_default="0"),
        sa.Column("start_date", sa.Date()),
        sa.Column("end_date", sa.Date()),
        sa.Column("required_skills", ARRAY(sa.String()), server_default="{}"),
        sa.Column("nice_to_have_skills", ARRAY(sa.String()), server_default="{}"),
        sa.Column("weight_skills", sa.Integer(), server_default="40"),
        sa.Column("weight_experience", sa.Integer(), server_default="30"),
        sa.Column("weight_health", sa.Integer(), server_default="30"),
        sa.Column("min_match_score", sa.Integer(), server_default="60"),
        sa.Column("cross_jd_rescan", sa.Boolean(), server_default="true"),
        sa.Column("embedding", Vector(384)),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index("ix_jobs_tenant_status", "jobs", ["tenant_id", "status"])
    op.execute("CREATE INDEX ix_jobs_embedding ON jobs USING ivfflat (embedding vector_cosine_ops) WITH (lists=100)")

    # profiles
    op.create_table("profiles",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id"), nullable=False),
        sa.Column("full_name", sa.String(200)),
        sa.Column("email", sa.String(320)),
        sa.Column("phone", sa.String(30)),
        sa.Column("location", sa.String(200)),
        sa.Column("linkedin_url", sa.String(500)),
        sa.Column("total_experience_months", sa.Integer(), server_default="0"),
        sa.Column("current_title", sa.String(200)),
        sa.Column("current_company", sa.String(200)),
        sa.Column("notice_period_days", sa.Integer()),
        sa.Column("skills", ARRAY(sa.String()), server_default="{}"),
        sa.Column("employment_history", JSONB, server_default="[]"),
        sa.Column("education", JSONB, server_default="[]"),
        sa.Column("projects", JSONB, server_default="[]"),
        sa.Column("certifications", ARRAY(sa.String()), server_default="{}"),
        sa.Column("raw_text", sa.Text()),
        sa.Column("file_path", sa.String(500)),
        sa.Column("file_name", sa.String(200)),
        sa.Column("ingest_source", sa.String(20), server_default="upload"),
        sa.Column("parse_status", sa.String(20), server_default="pending"),
        sa.Column("parse_error", sa.Text()),
        sa.Column("health_score", sa.Float()),
        sa.Column("health_breakdown", JSONB),
        sa.Column("embedding", Vector(384)),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index("ix_profiles_tenant", "profiles", ["tenant_id"])
    op.execute("CREATE INDEX ix_profiles_skills ON profiles USING gin (skills)")
    op.execute("CREATE INDEX ix_profiles_embedding ON profiles USING ivfflat (embedding vector_cosine_ops) WITH (lists=100)")

    # profile_scores
    op.create_table("profile_scores",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("profile_id", UUID(as_uuid=True), sa.ForeignKey("profiles.id"), nullable=False),
        sa.Column("job_id", UUID(as_uuid=True), sa.ForeignKey("jobs.id"), nullable=False),
        sa.Column("total_score", sa.Float(), nullable=False),
        sa.Column("skills_score", sa.Float()),
        sa.Column("experience_score", sa.Float()),
        sa.Column("health_score", sa.Float()),
        sa.Column("semantic_score", sa.Float()),
        sa.Column("matched_skills", ARRAY(sa.String()), server_default="{}"),
        sa.Column("missing_skills", ARRAY(sa.String()), server_default="{}"),
        sa.Column("partial_skills", ARRAY(sa.String()), server_default="{}"),
        sa.Column("synopsis", sa.Text()),
        sa.Column("synopsis_tags", JSONB),
        sa.Column("scored_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("validated", sa.Boolean(), server_default="false"),
        sa.UniqueConstraint("profile_id", "job_id", name="uq_profile_job_score"),
    )
    op.create_index("ix_scores_job_total", "profile_scores", ["job_id", "total_score"])

    # Row-level security
    for table in ["tenants", "users", "jobs", "profiles", "profile_scores"]:
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_table("profile_scores")
    op.drop_table("profiles")
    op.drop_table("jobs")
    op.drop_table("users")
    op.drop_table("tenants")
