"""
Resume Parser Service
─────────────────────
Flow:
  1. Extract raw text from PDF/DOCX (local, no API cost)
  2. Run spaCy NER for fast name/org/date extraction
  3. LLM pass (Haiku or Ollama) to extract structured JSON
  4. Compute employment health score
  5. Generate embedding via sentence-transformers

Cost: ~₹0.18/resume with Haiku, ₹0/resume with Ollama
"""
import json
import re
from pathlib import Path
from typing import Optional
import structlog
import spacy

from app.core.config import settings
from app.services.llm_service import LLMService
from app.services.embedding_service import EmbeddingService

logger = structlog.get_logger()

# Load spaCy model once
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    logger.warning("spaCy model not found, NER disabled")
    nlp = None

COMPANY_TIERS = {
    # Tier 1: FAANG / major tech
    "tier1": {"google", "meta", "amazon", "apple", "microsoft", "netflix",
              "openai", "anthropic", "stripe", "airbnb", "uber", "linkedin"},
    # Tier 2: Indian unicorns / top startups
    "tier2": {"flipkart", "razorpay", "zepto", "swiggy", "zomato", "cred",
              "meesho", "ola", "paytm", "phonepe", "freshworks", "zoho",
              "infosys", "wipro", "tcs", "hcl"},
    # Tier 3: funded startups / mid-market
    "tier3": set(),
}


class ResumeParser:
    """Parse resume files into structured ProfileData dict."""

    def __init__(self):
        self.llm = LLMService()
        self.embedding_svc = EmbeddingService()

    # ── Text extraction ──────────────────────────────────
    def extract_text(self, file_path: str) -> str:
        path = Path(file_path)
        suffix = path.suffix.lower()
        if suffix == ".pdf":
            return self._extract_pdf(file_path)
        elif suffix in (".docx", ".doc"):
            return self._extract_docx(file_path)
        elif suffix == ".txt":
            return path.read_text(errors="ignore")
        raise ValueError(f"Unsupported file type: {suffix}")

    def _extract_pdf(self, path: str) -> str:
        from pdfminer.high_level import extract_text
        try:
            return extract_text(path)
        except Exception as e:
            logger.error("PDF extraction failed", error=str(e))
            return ""

    def _extract_docx(self, path: str) -> str:
        from docx import Document
        doc = Document(path)
        return "\n".join(p.text for p in doc.paragraphs)

    # ── LLM structured parse ─────────────────────────────
    async def parse(self, file_path: str) -> dict:
        raw_text = self.extract_text(file_path)
        if not raw_text.strip():
            raise ValueError("Could not extract text from resume")

        # Truncate to ~4000 tokens to keep Haiku cost minimal
        truncated = raw_text[:12000]

        system_prompt = """You are a resume parser. Extract structured data from the resume text.
Return ONLY valid JSON — no markdown, no explanation.

JSON schema:
{
  "full_name": "string",
  "email": "string or null",
  "phone": "string or null",
  "location": "string or null",
  "linkedin_url": "string or null",
  "current_title": "string or null",
  "current_company": "string or null",
  "notice_period_days": integer or null,
  "skills": ["list of technical skills, lowercase"],
  "total_experience_months": integer,
  "employment_history": [
    {
      "company": "string",
      "title": "string",
      "start": "YYYY-MM or null",
      "end": "YYYY-MM or null (null = present)",
      "description": "string",
      "is_current": boolean
    }
  ],
  "education": [
    {"degree": "string", "institution": "string", "year": integer or null}
  ],
  "projects": [
    {"name": "string", "description": "string", "tech_stack": ["string"]}
  ],
  "certifications": ["string"]
}"""

        user_msg = f"Parse this resume:\n\n{truncated}"
        raw_json = await self.llm.complete(system=system_prompt, user=user_msg)

        try:
            data = json.loads(raw_json)
        except json.JSONDecodeError:
            # Try extracting JSON from response
            match = re.search(r"\{.*\}", raw_json, re.DOTALL)
            if match:
                data = json.loads(match.group())
            else:
                raise ValueError("LLM returned invalid JSON")

        # Enrich employment history with tenure and company tier
        data["employment_history"] = self._enrich_employment(data.get("employment_history", []))

        # Compute health score
        data["health_score"], data["health_breakdown"] = self._compute_health(data)

        # Generate embedding
        profile_text = self._build_profile_text(data)
        data["embedding"] = await self.embedding_svc.embed(profile_text)
        data["raw_text"] = raw_text

        return data

    # ── Employment enrichment ────────────────────────────
    def _enrich_employment(self, history: list) -> list:
        from datetime import date
        today = date.today()

        for role in history:
            try:
                start = self._parse_date(role.get("start"))
                end = self._parse_date(role.get("end")) if not role.get("is_current") else today
                if start and end:
                    role["tenure_months"] = max(0, (end.year - start.year) * 12 + end.month - start.month)
                else:
                    role["tenure_months"] = 0
            except Exception:
                role["tenure_months"] = 0

            # Company tier
            company_lower = role.get("company", "").lower()
            role["company_tier"] = "tier3"
            for tier, companies in COMPANY_TIERS.items():
                if any(c in company_lower for c in companies):
                    role["company_tier"] = tier
                    break

        return history

    def _parse_date(self, date_str: Optional[str]):
        if not date_str:
            return None
        from datetime import date
        try:
            parts = date_str.split("-")
            return date(int(parts[0]), int(parts[1]) if len(parts) > 1 else 1, 1)
        except Exception:
            return None

    # ── Employment Health Score ──────────────────────────
    def _compute_health(self, data: dict) -> tuple[float, dict]:
        history = data.get("employment_history", [])
        if not history:
            return 50.0, {"stability": 50, "company_tier": 50, "project_depth": 50, "trajectory": 50}

        # 1. Stability (35%): avg tenure, penalise < 12 months hops
        tenures = [r.get("tenure_months", 0) for r in history]
        avg_tenure = sum(tenures) / len(tenures) if tenures else 0
        hops = sum(1 for t in tenures if t < 12)
        stability = min(100, max(0, (avg_tenure / 36 * 80) - (hops * 10) + 20))

        # 2. Company Tier (25%)
        tier_scores = {"tier1": 100, "tier2": 80, "tier3": 55}
        best_tier = max(
            tier_scores.get(r.get("company_tier", "tier3"), 55) for r in history
        )
        avg_tier = sum(tier_scores.get(r.get("company_tier", "tier3"), 55) for r in history) / len(history)
        company_tier_score = (best_tier * 0.6 + avg_tier * 0.4)

        # 3. Project Depth (25%): scans descriptions for scale/ownership language
        ownership_words = {"led", "architected", "built", "owned", "designed", "launched", "scaled"}
        scale_patterns = [r"\d+[mk]?\+?\s*(users|customers|transactions|requests)", r"\$\d+"]
        project_depth = 50
        all_text = " ".join([
            r.get("description", "") for r in history
        ] + [p.get("description", "") for p in data.get("projects", [])])
        words_lower = set(all_text.lower().split())
        ownership_hit = len(ownership_words & words_lower)
        scale_hit = sum(1 for p in scale_patterns if re.search(p, all_text, re.IGNORECASE))
        project_depth = min(100, 50 + ownership_hit * 8 + scale_hit * 15)

        # 4. Career Trajectory (15%): title progression
        titles = [r.get("title", "").lower() for r in history]
        senior_words = {"senior", "lead", "principal", "staff", "head", "director", "vp", "architect"}
        trajectory = 60
        senior_count = sum(1 for t in titles if any(w in t for w in senior_words))
        if senior_count > 0:
            trajectory = min(100, 60 + senior_count * 10)

        breakdown = {
            "stability": round(stability),
            "company_tier": round(company_tier_score),
            "project_depth": round(project_depth),
            "trajectory": round(trajectory),
        }
        total = (
            breakdown["stability"] * 0.35 +
            breakdown["company_tier"] * 0.25 +
            breakdown["project_depth"] * 0.25 +
            breakdown["trajectory"] * 0.15
        )
        return round(total, 1), breakdown

    def _build_profile_text(self, data: dict) -> str:
        parts = [
            data.get("current_title", ""),
            data.get("current_company", ""),
            " ".join(data.get("skills", [])),
        ]
        for role in data.get("employment_history", []):
            parts.append(f"{role.get('title')} at {role.get('company')}: {role.get('description', '')}")
        return " ".join(filter(None, parts))[:2000]
