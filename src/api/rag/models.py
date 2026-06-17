from typing import List, Literal

from pydantic import BaseModel


class RAGQuery(BaseModel):
    query: str


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class RAGChatRequest(BaseModel):
    query: str
    # Guests only: prior turns the client wants the assistant to see, since the
    # server stores no state for unauthenticated requests. Ignored for logged-in
    # users — their persisted history is loaded from the database instead.
    history: List[ChatTurn] = []
