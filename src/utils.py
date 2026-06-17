import asyncio
import logging
from typing import Awaitable, Callable, TypeVar

from openai import AsyncOpenAI
from src.config import settings
from fastembed import SparseTextEmbedding

logger = logging.getLogger("recipe")

# Initialize client globally to avoid async lru_cache issues
client = AsyncOpenAI(
    api_key=settings.OPENAI_API_KEY,
    base_url=settings.BASE_URL
)

# Initialize sparse embedding model
sparse_model = SparseTextEmbedding("Qdrant/bm25")

T = TypeVar("T")


async def with_retries(
    factory: Callable[[], Awaitable[T]],
    *,
    attempts: int = 3,
    base_delay: float = 0.5,
    label: str = "external call",
) -> T:
    """
    Run an async call with simple exponential backoff. Retries transient failures
    (timeouts, rate limits, upstream 5xx) and re-raises the last error if all
    attempts fail, so callers can translate it into an HTTP error.
    """
    last_exc: Exception | None = None
    for attempt in range(1, attempts + 1):
        try:
            return await factory()
        except Exception as exc:  # noqa: BLE001 - retry any transient upstream error
            last_exc = exc
            logger.warning(
                "%s failed (attempt %d/%d): %s", label, attempt, attempts, exc
            )
            if attempt < attempts:
                await asyncio.sleep(base_delay * (2 ** (attempt - 1)))
    assert last_exc is not None
    raise last_exc


async def get_embeddings(recipe_text: str):
    async def _call():
        embedding_response = await client.embeddings.create(
            model=settings.EMBEDDING_MODEL,
            input=recipe_text,
            encoding_format="float",
        )
        return embedding_response.data[0].embedding

    return await with_retries(_call, label="embeddings")


def get_sparse_embedding(text: str):
    res = list(sparse_model.embed([text]))[0]
    return {
        "indices": res.indices.tolist(),
        "values": res.values.tolist()
    }
