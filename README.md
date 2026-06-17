# 🍳 Wasfat — Personal Recipe RAG

A retrieval-augmented search and Q&A engine over a personal cookbook. Recipes live in a
relational store (source of truth) and are mirrored into a vector store for **hybrid
semantic search** — dense embeddings + sparse BM25, fused with Reciprocal Rank Fusion and
refined by a reranking model — with an LLM generation layer on top to answer questions
grounded in your own recipes.

## Stack

| Concern | Choice |
|---|---|
| API | FastAPI |
| Relational store (source of truth) | SQLite via SQLAlchemy 2.0 |
| Vector store | Qdrant (hybrid: named `dense` + `sparse` vectors) |
| Dense embeddings | configurable, via an OpenAI-compatible gateway (OpenRouter) |
| Sparse embeddings | BM25 (`fastembed`, runs locally) |
| Reranking & generation | configurable models via the same gateway |
| Config | `pydantic-settings` (`.env`) |

## Architecture

```
        ┌──────────────┐
HTTP →  │   api/        │  route handlers
        │   /recipes    │  CRUD          ─┐
        │   /rag        │  search + chat  │
        └──────┬────────┘                 │
               │                          │
        ┌──────▼────────┐                 │
        │  services/    │  RecipeManager, RagService
        └──┬─────────┬──┘
           │         │
   ┌───────▼──┐  ┌───▼──────────┐
   │  db/     │  │ qdrant_manager│
   │ SQLite   │  │   Qdrant      │
   └──────────┘  └───────────────┘
```

**Write path:** a recipe is committed to SQLite, then embedded (dense + sparse) and upserted
into Qdrant under the same UUID, keeping the two stores aligned.

**Read path:** a query runs hybrid search (RRF over dense + sparse) → reranking → optional
LLM synthesis grounded in the retrieved recipes.

## Setup

Requires [uv](https://docs.astral.sh/uv/) and Docker.

```bash
# 1. Install dependencies
uv sync

# 2. Configure environment
cp .env.example .env
# then fill in OPENAI_API_KEY and valid model IDs (see notes below)

# 3. Start Qdrant
docker compose up -d qdrant

# 4. Run the API
uv run uvicorn src.main:app --reload
```

Interactive docs at http://localhost:8000/docs.

> **Model IDs:** `GENERATION_MODEL`, `EMBEDDING_MODEL`, and `RERANKING_MODEL` must be valid
> for your gateway. `COLLECTION_VECTOR_SIZE` must equal the embedding model's output
> dimension. Note that not every gateway serves `/embeddings` and `/rerank` endpoints —
> verify against your provider's catalog.

## Endpoints

### Recipes (`/recipes`)
| Method | Path | Description |
|---|---|---|
| POST | `/recipes/add` | Add a recipe (writes to SQLite + Qdrant) |
| GET | `/recipes/get/{id}` | Fetch one recipe |
| GET | `/recipes/list` | List all recipes |
| GET | `/recipes/search?title=` | Title substring search (SQL) |
| DELETE | `/recipes/delete/{id}` | Delete from both stores |

### RAG (`/rag`)
| Method | Path | Description |
|---|---|---|
| POST | `/rag/search` | Hybrid search + rerank, returns ranked recipes |
| POST | `/rag/chat` | Grounded natural-language answer + source recipes |

Example:

```bash
curl -X POST http://localhost:8000/rag/chat \
  -H "Content-Type: application/json" \
  -d '{"query": "what can I make with chickpeas?"}'
```

## License

MIT — see [LICENSE](LICENSE).
