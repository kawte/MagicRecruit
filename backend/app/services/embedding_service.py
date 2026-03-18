"""
Embedding Service
─────────────────
Uses sentence-transformers/all-MiniLM-L6-v2 (22MB, 384 dimensions).
Loaded once at startup into memory — zero latency per request.
Free, runs on CPU.
"""
from typing import List
import structlog

logger = structlog.get_logger()

_model = None


class EmbeddingService:
    @classmethod
    async def initialize(cls):
        global _model
        if _model is None:
            from sentence_transformers import SentenceTransformer
            logger.info("Loading embedding model...")
            _model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
            logger.info("Embedding model loaded", dims=384)

    async def embed(self, text: str) -> List[float]:
        global _model
        if _model is None:
            await self.initialize()
        embedding = _model.encode(text, normalize_embeddings=True)
        return embedding.tolist()

    async def embed_batch(self, texts: List[str]) -> List[List[float]]:
        global _model
        if _model is None:
            await self.initialize()
        embeddings = _model.encode(texts, normalize_embeddings=True, batch_size=32)
        return [e.tolist() for e in embeddings]
