"""
LLM Service — provider-agnostic wrapper.
Defaults to Claude Haiku (cheapest Anthropic model).
Falls back to local Ollama for zero-cost operation.
"""
import httpx
import structlog
from app.core.config import settings

logger = structlog.get_logger()


class LLMService:
    async def complete(self, system: str, user: str, max_tokens: int = 1024) -> str:
        if settings.LLM_PROVIDER == "anthropic":
            return await self._anthropic(system, user, max_tokens)
        return await self._ollama(system, user)

    async def _anthropic(self, system: str, user: str, max_tokens: int) -> str:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": settings.ANTHROPIC_API_KEY,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": settings.LLM_MODEL,
                    "max_tokens": max_tokens,
                    "system": system,
                    "messages": [{"role": "user", "content": user}],
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["content"][0]["text"]

    async def _ollama(self, system: str, user: str) -> str:
        async with httpx.AsyncClient(timeout=120) as client:
            resp = await client.post(
                f"{settings.OLLAMA_BASE_URL}/api/generate",
                json={
                    "model": settings.OLLAMA_MODEL,
                    "prompt": f"System: {system}\n\nUser: {user}",
                    "stream": False,
                },
            )
            resp.raise_for_status()
            return resp.json()["response"]
