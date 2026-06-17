from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from src.api.auth.models import RefreshRequest, Token, UserOut, UserRegister
from src.db.db import get_db
from src.db.models import User, UserRole
from src.rate_limit import limiter
from src.services.auth.dependencies import require_user
from src.services.auth.refresh_tokens import issue_refresh_token, revoke_refresh_token, rotate_refresh_token
from src.services.auth.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


def _issue_token_pair(db: Session, user: User) -> Token:
    access_token = create_access_token(subject=user.id, role=user.role.value)
    refresh_token = issue_refresh_token(db, user.id)
    return Token(access_token=access_token, refresh_token=refresh_token)


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/hour")
def register(request: Request, payload: UserRegister, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    user = User(
        id=str(uuid4()),
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role=UserRole.user,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
@limiter.limit("5/minute")
def login(request: Request, form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")

    return _issue_token_pair(db, user)


@router.post("/refresh", response_model=Token)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    """
    Exchanges a refresh token for a new access token, rotating the refresh
    token in the process. A previously-rotated (already-used) refresh token is
    treated as a sign of theft/replay and revokes the entire session.
    """
    result = rotate_refresh_token(db, payload.refresh_token)
    if result is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token")

    user, new_refresh_token = result
    access_token = create_access_token(subject=user.id, role=user.role.value)
    return Token(access_token=access_token, refresh_token=new_refresh_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: RefreshRequest, db: Session = Depends(get_db)):
    """Revokes a refresh token early, ending that session. The current access
    token (if any) remains valid until its short natural expiry."""
    revoke_refresh_token(db, payload.refresh_token)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(require_user)):
    return user
