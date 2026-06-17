from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from src.db.models import Base
from src.config import settings

is_sqlite = settings.DB_URL.startswith("sqlite")

# check_same_thread is a SQLite-only argument; omit it for other backends.
connect_args = {"check_same_thread": False} if is_sqlite else {}

engine = create_engine(
    settings.DB_URL,
    connect_args=connect_args,
    echo=False,
)

if is_sqlite:
    # SQLite ignores ON DELETE CASCADE on foreign keys unless this is enabled
    # per-connection — without it, e.g. deleting a User leaves orphaned rows
    # in chat_messages instead of cascading.
    @event.listens_for(engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()
SessionLocal = sessionmaker(
    autocommit=False, 
    autoflush=False, 
    bind=engine
)

def init_db():
    # Creates the .db file and all tables if they don't exist yet
    Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()