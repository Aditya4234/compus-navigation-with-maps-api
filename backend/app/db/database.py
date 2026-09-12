from sqlalchemy import create_engine, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from app.core.config import settings

database_url = settings.DATABASE_URL
if database_url.startswith("postgresql://"):
    database_url = database_url.replace("postgresql://", "postgresql+psycopg2://", 1)

connect_args = {}
if "sqlite" in database_url:
    connect_args = {"check_same_thread": False}

engine = create_engine(database_url, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def ensure_schema():
    """Add columns introduced after first create_all (SQLite local DBs)."""
    if "sqlite" not in str(engine.url):
        return
    with engine.begin() as conn:
        try:
            cols = [row[1] for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()]
        except Exception:
            return
        if cols and "username" not in cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN username VARCHAR(100)"))

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
