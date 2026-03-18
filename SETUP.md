# Magic Recruit — Setup Guide

## Prerequisites

Install these first:
- **Docker Desktop**: https://www.docker.com/products/docker-desktop/
- **Git**: https://git-scm.com/downloads  (or just extract the zip)

---

## Step 1 — Extract the project

Unzip `magic-recruit-complete.zip` to a folder, e.g.:
- Windows: `C:\Projects\magic-recruit\`
- Mac/Linux: `~/projects/magic-recruit/`

---

## Step 2 — The .env file is already included

The `.env` file is pre-configured for local development.
It uses **Ollama** (free, local AI) by default.

**To use Claude Haiku instead** (better accuracy, ~₹0.18/resume):
Open `.env` in any text editor and change:
```
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

---

## Step 3 — Start everything

Open a terminal in the project folder and run:

### Windows (Command Prompt or PowerShell):
```
docker-compose up -d
```

### Mac / Linux:
```
docker-compose up -d
```

Wait ~2 minutes for images to download and services to start.

---

## Step 4 — Run database migrations

### Windows:
```
docker-compose exec api alembic upgrade head
```

### Mac / Linux:
```
docker-compose exec api alembic upgrade head
```

---

## Step 5 — Open the app

Visit: **http://localhost:3000**

Click "Create Free Workspace" to register your first account.

---

## Optional: Free local AI with Ollama

If you want zero-cost resume parsing:

1. Install Ollama: https://ollama.ai
2. Run: `ollama pull mistral`
3. The `.env` already has `LLM_PROVIDER=ollama` set

---

## Useful commands

```bash
# View logs
docker-compose logs -f api

# View logs for specific service
docker-compose logs -f worker

# Stop everything
docker-compose down

# Stop + delete database (fresh start)
docker-compose down -v

# Restart just the API
docker-compose restart api

# Check what's running
docker-compose ps
```

---

## Services and ports

| Service  | URL                          | Description              |
|----------|------------------------------|--------------------------|
| Frontend | http://localhost:3000        | Next.js web app          |
| API      | http://localhost:8000        | FastAPI backend          |
| API Docs | http://localhost:8000/api/docs | Swagger UI             |
| Flower   | http://localhost:5555        | Celery task monitor      |
| DB       | localhost:5432               | PostgreSQL (internal)    |
| Redis    | localhost:6379               | Redis (internal)         |

---

## Troubleshooting

**"docker-compose: command not found"**
→ Install Docker Desktop from https://www.docker.com/products/docker-desktop/

**"port 3000 already in use"**
→ Change `"3000:3000"` to `"3001:3000"` in `docker-compose.yml` and visit http://localhost:3001

**"port 8000 already in use"**
→ Change `"8000:8000"` to `"8001:8000"` in `docker-compose.yml`

**Frontend shows blank page / can't connect to API**
→ Make sure both `api` and `web` containers are running: `docker-compose ps`

**Resumes not parsing**
→ Check worker logs: `docker-compose logs -f worker`
→ If using Ollama, make sure Ollama is running locally: `ollama serve`

**Windows: "no such file or directory: .env"**
→ The `.env` file is already in the zip. Make sure you extracted all files.
   In Windows Explorer, right-click the zip → "Extract All"
