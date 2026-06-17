from src.qdrant_manager import QdrantManager
from src.config import settings

qdrant_manager = QdrantManager(
    url=settings.QDRANT_HOST,
)