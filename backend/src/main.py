from fastapi import FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from src.api.auth.route import router as auth_router
from src.api.recipes.route import router as recipes_router
from src.api.rag.route import router as rag_router

from src.config import settings
from src import qdrant_manager
from src.rate_limit import limiter

async def lifespan(app: FastAPI):
    # Initialize the database connection and create tables if they don't exist
    from src.db.db import init_db
    from src.services.auth.bootstrap import seed_admin
    init_db()
    seed_admin()
    qdrant_manager.create_collection(
        collection_name=settings.QDRANT_COLLECTION_NAME,
        vector_size=settings.COLLECTION_VECTOR_SIZE,
        use_hybrid=True
    )
    yield
    pass

app = FastAPI(lifespan=lifespan)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

cors_origins = ["*"] if settings.CORS_ORIGINS == "*" else [o.strip() for o in settings.CORS_ORIGINS.split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,  # Bearer tokens, not cookies — no credentials needed.
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(recipes_router)
app.include_router(rag_router)


@app.get("/health", tags=["health"])
def health(response: Response):
    """Liveness/readiness probe: reports app status and Qdrant connectivity."""
    qdrant_ok = qdrant_manager.is_healthy()
    if not qdrant_ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return {
        "status": "ok" if qdrant_ok else "degraded",
        "qdrant": "up" if qdrant_ok else "down",
    }
