"""
Test suite for Magic Recruit backend.
Run: pytest tests/ -v
"""
import pytest
import asyncio
from httpx import AsyncClient
from app.main import app
from app.services.resume_parser import ResumeParser
from app.services.scoring_service import ScoringService


# ── Resume Parser Tests ───────────────────────────────
class TestResumeParser:
    def test_employment_health_stable(self):
        parser = ResumeParser()
        data = {
            "employment_history": [
                {"company": "razorpay",  "title": "Senior Engineer", "tenure_months": 36, "description": "Led backend services for 2M users. Architected payment gateway.", "company_tier": "tier2"},
                {"company": "flipkart",  "title": "Engineer",        "tenure_months": 24, "description": "Built recommendation engine.", "company_tier": "tier2"},
            ],
            "projects": [],
        }
        score, breakdown = parser._compute_health(data)
        assert score >= 70, f"Expected ≥70 for stable candidate, got {score}"
        assert breakdown["stability"] >= 70
        assert breakdown["company_tier"] >= 70

    def test_employment_health_hopper(self):
        parser = ResumeParser()
        data = {
            "employment_history": [
                {"company": "startup_a", "title": "Dev", "tenure_months": 8,  "description": "Worked on API.", "company_tier": "tier3"},
                {"company": "startup_b", "title": "Dev", "tenure_months": 6,  "description": "Frontend work.", "company_tier": "tier3"},
                {"company": "startup_c", "title": "Dev", "tenure_months": 10, "description": "Mobile dev.",   "company_tier": "tier3"},
            ],
            "projects": [],
        }
        score, breakdown = parser._compute_health(data)
        assert score < 65, f"Expected <65 for job-hopper, got {score}"
        assert breakdown["stability"] < 60

    def test_project_depth_ownership_language(self):
        parser = ResumeParser()
        data = {
            "employment_history": [
                {
                    "company": "google", "title": "Staff Engineer",
                    "tenure_months": 36,
                    "description": "Architected and led migration of 10M+ user data pipeline. Built real-time streaming serving $500M revenue.",
                    "company_tier": "tier1"
                },
            ],
            "projects": [],
        }
        _, breakdown = parser._compute_health(data)
        assert breakdown["project_depth"] >= 80, f"Expected high project depth, got {breakdown['project_depth']}"

    def test_company_tier_faang(self):
        parser = ResumeParser()
        history = [{"company": "Google", "title": "SWE", "start": "2020-01", "end": "2023-01", "description": "", "is_current": False}]
        enriched = parser._enrich_employment(history)
        assert enriched[0]["company_tier"] == "tier1"

    def test_skill_extraction_text(self):
        """Test that text extraction returns non-empty string for a .txt file."""
        import tempfile, os
        content = "John Doe\nReact, Node.js, PostgreSQL\n5 years experience"
        with tempfile.NamedTemporaryFile(mode="w", suffix=".txt", delete=False) as f:
            f.write(content)
            path = f.name
        parser = ResumeParser()
        text = parser.extract_text(path)
        os.unlink(path)
        assert "React" in text
        assert "John" in text


# ── Scoring Service Tests ─────────────────────────────
class TestScoringService:
    def _make_profile(self, skills, months, health):
        from unittest.mock import MagicMock
        p = MagicMock()
        p.skills = skills
        p.total_experience_months = months
        p.health_score = health
        p.embedding = None
        return p

    def _make_job(self, required, nice=None, min_exp=0, weights=(40, 30, 30)):
        from unittest.mock import MagicMock
        j = MagicMock()
        j.required_skills = required
        j.nice_to_have_skills = nice or []
        j.min_experience_years = min_exp
        j.weight_skills = weights[0]
        j.weight_experience = weights[1]
        j.weight_health = weights[2]
        j.embedding = None
        return j

    def test_perfect_skill_match(self):
        svc = ScoringService(None)
        p = self._make_profile(["react", "node.js", "postgresql"], 60, 80)
        j = self._make_job(["react", "node.js", "postgresql"])
        score, matched, missing, partial = svc._score_skills(p, j)
        assert score == 100.0
        assert set(matched) == {"react", "node.js", "postgresql"}
        assert missing == []

    def test_zero_skill_match(self):
        svc = ScoringService(None)
        p = self._make_profile(["java", "spring"], 60, 80)
        j = self._make_job(["react", "node.js", "postgresql"])
        score, matched, missing, _ = svc._score_skills(p, j)
        assert score == 0.0
        assert matched == []
        assert set(missing) == {"react", "node.js", "postgresql"}

    def test_partial_skill_match(self):
        svc = ScoringService(None)
        p = self._make_profile(["javascript", "node"], 60, 80)
        j = self._make_job(["react", "node.js"])
        score, matched, missing, partial = svc._score_skills(p, j)
        # "node" partially matches "node.js"
        assert len(partial) > 0

    def test_experience_scoring(self):
        svc = ScoringService(None)
        j = self._make_job([], min_exp=4)

        p_exact = self._make_profile([], 48, 80)   # exactly 4 years
        p_over  = self._make_profile([], 72, 80)   # 6 years
        p_under = self._make_profile([], 24, 80)   # 2 years

        assert svc._score_experience(p_over, j) > svc._score_experience(p_exact, j)
        assert svc._score_experience(p_exact, j) > svc._score_experience(p_under, j)
        assert svc._score_experience(p_under, j) < 85


# ── API Tests ─────────────────────────────────────────
@pytest.mark.asyncio
class TestAuthAPI:
    async def test_register_and_login(self):
        async with AsyncClient(app=app, base_url="http://test") as client:
            # Register
            reg = await client.post("/api/v1/auth/register", json={
                "tenant_name": "Test Corp",
                "email": "test@testcorp.com",
                "password": "testpassword123",
                "full_name": "Test User",
            })
            assert reg.status_code == 201
            data = reg.json()
            assert "access_token" in data
            assert data["role"] == "admin"

            # Login
            login = await client.post(
                "/api/v1/auth/login",
                data={"username": "test@testcorp.com", "password": "testpassword123"},
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            assert login.status_code == 200
            assert "access_token" in login.json()

    async def test_protected_route_requires_auth(self):
        async with AsyncClient(app=app, base_url="http://test") as client:
            r = await client.get("/api/v1/jobs/")
            assert r.status_code == 401
