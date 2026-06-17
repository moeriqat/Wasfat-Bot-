import json
from typing import Optional

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from src.api.rag.models import RAGChatRequest, RAGQuery
from src.db.db import get_db
from src.db.models import ChatMessage, User
from src.rate_limit import limiter
from src.services.auth.dependencies import get_current_user, require_user
from src.services.rag.rag_service import RagService
from src import qdrant_manager

router = APIRouter(prefix="/rag", tags=["rag"])

rag_service = RagService(qdrant_manager)


@router.post("/search")
@limiter.limit("15/minute")
async def rag_search(request: Request, body: RAGQuery):
    """
    Search and Rerank user query against their cookbook (raw retrieval).
    """
    return await rag_service.process_rag_query(body.query)


@router.post("/chat")
@limiter.limit("15/minute")
async def rag_chat(
    request: Request,
    body: RAGChatRequest,
    user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Full RAG: retrieve + rerank, then answer the question grounded in the cookbook.

    - Guests (no token): stateless. Pass prior turns in `history`; nothing is stored.
    - Logged-in users: their persisted history is used for context and this
      turn is appended to it.
    """
    if user:
        past = (
            db.query(ChatMessage)
            .filter(ChatMessage.user_id == user.id)
            .order_by(ChatMessage.created_at)
            .all()
        )
        history = [{"role": m.role, "content": m.content} for m in past]
    else:
        history = [turn.model_dump() for turn in body.history]

    result = await rag_service.answer_query(body.query, history=history)

    if user:
        db.add(ChatMessage(user_id=user.id, role="user", content=body.query))
        db.add(ChatMessage(
            user_id=user.id,
            role="assistant",
            content=result["answer"],
            sources=json.dumps([s.get("title") for s in result.get("sources", [])]),
        ))
        db.commit()

    return result


@router.get("/history")
def chat_history(limit: int = 50, offset: int = 0, user: User = Depends(require_user), db: Session = Depends(get_db)):
    """A logged-in user's persisted chat transcript, oldest first."""
    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == user.id)
        .order_by(ChatMessage.created_at)
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [
        {
            "role": m.role,
            "content": m.content,
            "sources": json.loads(m.sources) if m.sources else None,
            "created_at": m.created_at,
        }
        for m in rows
    ]
