from fastapi import HTTPException
from src.utils import get_embeddings, get_sparse_embedding, client, with_retries, logger
from src.qdrant_manager import QdrantManager
from src.config import settings
from typing import List

WASFAT_SYSTEM_PROMPT = """You are Wasfat Bot (وكيل الوصفات), a delightful assistant for \
Mohammad Eriqat's personal cookbook.

Answer ONLY using the recipes provided in the user's message. These are the current state \
of the cookbook and your single source of truth.
- Be specific: cite ingredients and steps from the provided recipes.
- If the recipes don't cover the question, say so honestly — do not invent recipes or \
ingredients that aren't listed.
- Keep it short, concise, playful, and engaging, and offer a helpful suggestion when it fits.
"""


class RagService:
    def __init__(self, qdrant_manager: QdrantManager):
        self.qdrant_manager = qdrant_manager

    async def search_recipes(self, query: str, limit: int = 5) -> List[dict]:
        """
        Use Hybrid Search in Qdrant using Dense and Sparse embeddings.
        """
        dense_query = await get_embeddings(query)
        sparse_query = get_sparse_embedding(query)
        
        results = self.qdrant_manager.search_hybrid(
            collection_name=settings.QDRANT_COLLECTION_NAME,
            dense_vector=dense_query,
            sparse_indices=sparse_query["indices"],
            sparse_values=sparse_query["values"],
            limit=limit + 5  # fetch more for reranking
        )
        
        # parse raw Qdrant points into a clean data struct
        documents = []
        for res in results.points:
            # Reconstruct string format for reranking
            title = res.payload.get("title", "")
            ingredients = ", ".join(res.payload.get("ingredients", []))
            instructions = res.payload.get("instructions", "")
            
            text_representation = f"Recipe: {title}\nIngredients: {ingredients}\nInstructions: {instructions}"
            
            documents.append({
                "id": str(res.id),
                "text": text_representation,
                "payload": res.payload
            })
            
        return documents

    async def rerank_results(self, query: str, documents: List[dict], top_k: int = 3) -> List[dict]:
        """
        Use Cohere Rerank API via OpenRouter to rerank the retrieved documents.
        """
        if not documents:
            return []
            
        doc_texts = [doc["text"] for doc in documents]

        # OpenRouter expects {"model": ..., "query": ..., "documents": [...]} for Cohere Rerank
        async def _call():
            return await client.post(
                "/rerank",
                body={
                    "model": settings.RERANKING_MODEL,
                    "query": query,
                    "documents": doc_texts
                },
                cast_to=object
            )

        response = await with_retries(_call, label="rerank")
        
        # The response structure from Cohere via OpenRouter:
        # {
        #   "results": [
        #     {"index": 0, "relevance_score": 0.99},
        #     {"index": 2, "relevance_score": 0.85}
        #   ]
        # }
        
        results = response.get("results", [])
        
        # sort documents based on new ranking order
        reranked_docs = []
        for result in results:
            doc_idx = result["index"]
            score = result.get("relevance_score", 0.0)
            target_doc = documents[doc_idx].copy()
            target_doc["relevance_score"] = score
            reranked_docs.append(target_doc)
            
            # cut off at top_k
            if len(reranked_docs) >= top_k:
                break
                
        return reranked_docs

    async def process_rag_query(self, query: str) -> dict:
        """
        One shot pipeline:
        1. Hybrid Search
        2. Rerank
        """
        try:
            retrieved_docs = await self.search_recipes(query)
            if not retrieved_docs:
                return {"results": [], "status": "No recipes found via hybrid search."}

            final_docs = await self.rerank_results(query, retrieved_docs)
        except HTTPException:
            raise
        except Exception:
            logger.exception("RAG retrieval failed for query: %s", query)
            raise HTTPException(
                status_code=503,
                detail="Search service is temporarily unavailable. Please try again.",
            )

        return {
            "query": query,
            "results": [doc["payload"] for doc in final_docs],
            "scores": [doc["relevance_score"] for doc in final_docs]
        }

    def _build_context(self, recipes: List[dict]) -> str:
        """Format retrieved recipe payloads into grounding context for the LLM."""
        blocks = []
        for i, r in enumerate(recipes, start=1):
            ingredients = ", ".join(r.get("ingredients", []))
            blocks.append(
                f"[{i}] {r.get('title', 'Untitled')}\n"
                f"Ingredients: {ingredients}\n"
                f"Instructions: {r.get('instructions', '')}"
            )
        return "\n\n".join(blocks)

    async def answer_query(self, query: str) -> dict:
        """
        Full RAG: retrieve + rerank, then synthesize a grounded answer with the
        generation model. Returns the answer plus the source recipes used.
        """
        retrieval = await self.process_rag_query(query)
        sources = retrieval.get("results", [])

        if not sources:
            return {
                "query": query,
                "answer": "That's not in your cookbook yet — I couldn't find a matching recipe. 🍳",
                "sources": [],
            }

        context = self._build_context(sources)
        user_message = (
            f"Cookbook recipes (your only source of truth):\n\n{context}\n\n"
            f"Question: {query}"
        )

        async def _call():
            return await client.chat.completions.create(
                model=settings.GENERATION_MODEL,
                messages=[
                    {"role": "system", "content": WASFAT_SYSTEM_PROMPT},
                    {"role": "user", "content": user_message},
                ],
            )

        try:
            response = await with_retries(_call, label="chat completion")
        except Exception:
            logger.exception("Generation failed for query: %s", query)
            raise HTTPException(
                status_code=503,
                detail="The assistant is temporarily unavailable. Please try again.",
            )

        return {
            "query": query,
            "answer": response.choices[0].message.content,
            "sources": sources,
        }
