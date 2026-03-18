-- Enable pgvector
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Row-Level Security will be applied via Alembic migrations
-- This script runs on first container start
