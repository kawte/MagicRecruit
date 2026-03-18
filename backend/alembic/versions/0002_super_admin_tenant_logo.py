"""Add tenant logo_url, nullable tenant_id for super admins

Revision ID: 0002_super_admin
Revises: 0001_initial
Create Date: 2026-03-16
"""
from alembic import op
import sqlalchemy as sa

revision = "0002_super_admin"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade():
    # Add logo_url to tenants
    op.add_column("tenants", sa.Column("logo_url", sa.String(500), nullable=True))

    # Make tenant_id nullable (super_admin users have no tenant)
    op.alter_column("users", "tenant_id", existing_type=sa.UUID(), nullable=True)

    # Drop the unique constraint that requires tenant_id (it blocks NULL tenant_id)
    op.drop_constraint("uq_user_tenant_email", "users", type_="unique")
    # Re-create as a partial unique index (only for non-null tenant_id)
    op.execute(
        "CREATE UNIQUE INDEX uq_user_tenant_email ON users (tenant_id, email) "
        "WHERE tenant_id IS NOT NULL"
    )
    # Also ensure super_admin emails are globally unique
    op.execute(
        "CREATE UNIQUE INDEX uq_super_admin_email ON users (email) "
        "WHERE tenant_id IS NULL"
    )


def downgrade():
    op.execute("DROP INDEX IF EXISTS uq_super_admin_email")
    op.execute("DROP INDEX IF EXISTS uq_user_tenant_email")
    op.create_unique_constraint("uq_user_tenant_email", "users", ["tenant_id", "email"])
    op.alter_column("users", "tenant_id", existing_type=sa.UUID(), nullable=False)
    op.drop_column("tenants", "logo_url")
