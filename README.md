# Magic Recruit — AI Recruitment Platform
### by [genniesphere.ai](https://genniesphere.ai)

Full-stack, production-ready AI recruitment platform with multitenant support, semantic profile search via pgvector, and low-cost resume parsing.

---

## Stack

| Layer         | Technology                                      |
|---------------|-------------------------------------------------|
| Frontend      | Next.js 14 · TypeScript · Tailwind CSS · React Query |
| Backend       | FastAPI · Python 3.12 · SQLAlchemy 2 (async)    |
| Database      | PostgreSQL 16 + pgvector (384-dim embeddings)   |
| Queue         | Celery + Redis                                  |
| AI / Parsing  | Claude Haiku (default) or Ollama/Mistral (free) |
| Embeddings    | sentence-transformers/all-MiniLM-L6-v2 (local)  |
| Auth          | JWT · OAuth 2.0 · MSAL · Google OAuth           |
| Infra         | Docker Compose · Nginx                          |

---

## Quick Start

### 1. Clone & configure
```bash
git clone https://github.com/your-org/magic-recruit
cd magic-recruit
cp .env.example .env
# Edit .env — set SECRET_KEY, ANTHROPIC_API_KEY (or switch to Ollama)
```

### 2. Start with Docker Compose
```bash
docker-compose up -d
```

Services:
- **Frontend**: http://localhost:3000
- **API docs**: http://localhost:8000/api/docs
- **Flower (Celery monitor)**: http://localhost:5555

### 3. Run migrations
```bash
docker-compose exec api alembic upgrade head
```

### 4. Create first admin user
```bash
# POST /api/v1/auth/register
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"tenant_name":"Acme Corp","email":"admin@acme.com","password":"changeme","full_name":"Admin"}'
```

---

## Local Development (no Docker)

### Backend
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python -m spacy download en_core_web_sm

# Start DB: docker-compose up -d db redis
alembic upgrade head
uvicorn app.main:app --reload --port 8000

# In another terminal — Celery worker
celery -A app.core.celery_app worker --loglevel=info
```

### Frontend
```bash
cd frontend
npm install
npm run dev  # http://localhost:3000
```

---

## Architecture

```
┌─────────────┐     ┌───────────┐     ┌──────────────────┐
│  Next.js UI │────▶│  FastAPI  │────▶│  PostgreSQL 16   │
│  (port 3000)│     │  (port 8000)     │  + pgvector      │
└─────────────┘     └─────┬─────┘     └──────────────────┘
                          │                      ▲
                    ┌─────▼─────┐               │
                    │  Celery   │───────────────┘
                    │  Worker   │  async parse + score
                    └─────┬─────┘
                          │
               ┌──────────┴──────────┐
               │                     │
        ┌──────▼──────┐    ┌─────────▼──────┐
        │ Claude Haiku│    │ Ollama (local) │
        │  (₹0.18/res)│    │   (₹0.00/res) │
        └─────────────┘    └────────────────┘
```

---

## Key Features

### Resume Parsing — Low Cost
- **Parse once, score many JDs** — pgvector embedding cached per profile
- Configurable engine: Ollama (free) or Claude Haiku (₹0.18/resume)
- Supports PDF, DOCX, plain text
- Async Celery queue — bulk upload non-blocking

### Scoring Engine
- **Pass 1** (deterministic): skill overlap, experience gap, employment health — instant, free
- **Pass 2** (LLM): synopsis generation for top matches only — ~₹0.05/score
- **Semantic similarity**: pgvector cosine distance between profile and JD embeddings
- **Cross-JD re-scan**: one parse triggers scoring against all active JDs at zero extra cost

### Employment Health Score (0–100)
| Factor            | Weight | Logic |
|-------------------|--------|-------|
| Stability         | 35%    | Avg tenure, penalise <12mo hops |
| Company Tier      | 25%    | FAANG/unicorn/startup/services |
| Project Depth     | 25%    | Scale language, ownership verbs |
| Career Trajectory | 15%    | Title progression over time |

### Security
- JWT access tokens (60min) + refresh tokens (30 days)
- Microsoft Graph: `Mail.Read` scope only, MSAL token refresh
- Gmail: `gmail.readonly` scope only
- PostgreSQL row-level security per tenant
- PII masking before scoring (configurable)
- AES-256 at rest, TLS in transit

### Multitenancy
- Tenant isolated by `tenant_id` FK on all tables
- Subdomain routing (`acme.app.genniesphere.ai`)
- Per-tenant: users, roles (admin/recruiter/viewer), JDs, profiles, scores

---

## Environment Variables

See `.env.example` for full list. Critical variables:

| Variable | Description |
|----------|-------------|
| `SECRET_KEY` | JWT signing key — `openssl rand -hex 32` |
| `ANTHROPIC_API_KEY` | Anthropic API key for Claude Haiku |
| `LLM_PROVIDER` | `anthropic` or `ollama` |
| `AZURE_CLIENT_ID` | Microsoft app for Outlook/OneDrive OAuth |
| `GOOGLE_CLIENT_ID` | Google app for Gmail OAuth |

---

## Cost Estimate (1,000 resumes/month)

| Engine        | Parse cost | Score cost | Total/mo |
|---------------|-----------|-----------|---------|
| Ollama (local)| ₹0        | ₹50 (synopsis) | ~₹50  |
| Claude Haiku  | ₹180      | ₹50        | ~₹230   |
| Market avg    | ₹2,500+   | —          | ₹2,500+ |

---

## License
MIT — © genniesphere.ai
