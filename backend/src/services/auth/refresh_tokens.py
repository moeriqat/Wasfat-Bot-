import logging
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from uuid import uuid4

from sqlalchemy.orm import Session

from src.config import settings
from src.db.models import RefreshToken, User
from src.services.auth.security import generate_refresh_token, hash_refresh_token

logger = logging.getLogger("recipe")


def _utcnow() -> datetime:
    # SQLite round-trips datetimes as naive, so every value compared against
    # one read back from the DB must also be naive — otherwise comparisons
    # between aware and naive datetimes raise a TypeError.
    return datetime.now(timezone.utc).replace(tzinfo=None)


def issue_refresh_token(db: Session, user_id: str) -> str:
    """Creates and persists a new refresh token, returning the raw value for the client."""
    raw_token = generate_refresh_token()
    db.add(RefreshToken(
        id=str(uuid4()),
        user_id=user_id,
        token_hash=hash_refresh_token(raw_token),
        expires_at=_utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    ))
    db.commit()
    return raw_token


def rotate_refresh_token(db: Session, raw_token: str) -> Optional[Tuple[User, str]]:
    """
    Validates a refresh token and, if valid, revokes it and issues a new one
    (rotation). Returns (user, new_raw_token), or None if the token is invalid,
    expired, or already revoked.

    Reuse detection: a *revoked* token being presented again means it was either
    replayed after rotation or stolen — in either case, every refresh token for
    that user is revoked so the attacker (or stale client) is locked out too.
    """
    token_hash = hash_refresh_token(raw_token)
    record = db.query(RefreshToken).filter(RefreshToken.token_hash == token_hash).first()
    if record is None:
        return None

    if record.revoked_at is not None:
        logger.warning("Refresh token reuse detected for user %s; revoking all sessions", record.user_id)
        db.query(RefreshToken).filter(
            RefreshToken.user_id == record.user_id,
            RefreshToken.revoked_at.is_(None),
        ).update({"revoked_at": _utcnow()})
        db.commit()
        return None

    if record.expires_at < _utcnow():
        return None

    user = db.query(User).filter(User.id == record.user_id).first()
    if user is None:
        return None

    record.revoked_at = _utcnow()
    db.commit()

    new_raw_token = issue_refresh_token(db, user.id)
    return user, new_raw_token


def revoke_refresh_token(db: Session, raw_token: str) -> bool:
    """Used for logout. Returns True if a matching, still-active token was revoked."""
    token_hash = hash_refresh_token(raw_token)
    record = db.query(RefreshToken).filter(
        RefreshToken.token_hash == token_hash,
        RefreshToken.revoked_at.is_(None),
    ).first()
    if record is None:
        return False
    record.revoked_at = _utcnow()
    db.commit()
    return True
