from fastapi import APIRouter
from src.services.rag.rag_service import RagService
from src.api.rag.models import RAGQuery
from src import qdrant_manager

router = APIRouter(prefix="/rag", tags=["rag"])

rag_service = RagService(qdrant_manager)



@router.post("/search")
async def rag_search(request: RAGQuery):
    """
    Search and Rerank user query against their cookbook (raw retrieval).
    """
    return await rag_service.process_rag_query(request.query)


@router.post("/chat")
async def rag_chat(request: RAGQuery):
    """
    Full RAG: retrieve + rerank, then answer the question grounded in the cookbook.
    """
    return await rag_service.answer_query(request.query)
