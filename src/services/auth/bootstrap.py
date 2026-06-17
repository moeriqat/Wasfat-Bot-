import logging
from uuid import uuid4

from src.config import settings
from src.db.db import SessionLocal
from src.db.models import User, UserRole
from src.services.auth.security import hash_password

logger = logging.getLogger("recipe")


def seed_admin() -> None:
    """Idempotently create the first admin account from ADMIN_EMAIL/ADMIN_PASSWORD."""
    if not settings.ADMIN_EMAIL or not settings.ADMIN_PASSWORD:
        logger.warning("ADMIN_EMAIL/ADMIN_PASSWORD not set; skipping admin bootstrap.")
        return

    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == settings.ADMIN_EMAIL).first():
            return
        admin = User(
            id=str(uuid4()),
            email=settings.ADMIN_EMAIL,
            hashed_password=hash_password(settings.ADMIN_PASSWORD),
            role=UserRole.admin,
        )
        db.add(admin)
        db.commit()
        logger.info("Bootstrapped admin user: %s", settings.ADMIN_EMAIL)
    finally:
        db.close()
