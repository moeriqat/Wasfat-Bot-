from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    OPENAI_API_KEY: str
    BASE_URL: str

    GENERATION_MODEL: str
    EMBEDDING_MODEL: str
    RERANKING_MODEL: str

    QDRANT_HOST: str
    QDRANT_COLLECTION_NAME: str
    COLLECTION_VECTOR_SIZE: int

    DB_URL: str

    # Auth
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # First admin account, created on startup if it doesn't exist yet.
    ADMIN_EMAIL: Optional[str] = None
    ADMIN_PASSWORD: Optional[str] = None

    # Comma-separated list of allowed origins, or "*" for any.
    CORS_ORIGINS: str = "*"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

settings = Settings()