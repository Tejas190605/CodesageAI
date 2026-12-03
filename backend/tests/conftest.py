import os
import pytest
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import sessionmaker

# Establish safe test environment variables BEFORE importing app modules
os.environ["GEMINI_API_KEY"] = "test-gemini-api-key-12345"
os.environ["GITHUB_TOKEN"] = "test-github-token-67890"
os.environ["GITHUB_WEBHOOK_SECRET"] = "test-webhook-secret-abcde"
os.environ["DATABASE_URL"] = "sqlite:///:memory:"

import app.models  # Register all ORM models on Base.metadata
from starlette.testclient import TestClient
from app.main import app as fastapi_app
from app.database import Base, get_db, SessionLocal, engine as db_engine


@pytest.fixture(autouse=True)
def setup_test_database():
    """Sets up a clean shared in-memory database schema for every test."""
    test_engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )
    Base.metadata.create_all(bind=test_engine)
    SessionLocal.configure(bind=test_engine)

    def _override_get_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    fastapi_app.dependency_overrides[get_db] = _override_get_db
    yield
    fastapi_app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)
    SessionLocal.configure(bind=db_engine)


@pytest.fixture
def db_session():
    """Returns a test database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def client() -> TestClient:
    """Unauthenticated FastAPI TestClient fixture."""
    return TestClient(fastapi_app)


@pytest.fixture
def admin_headers(db_session) -> dict:
    """Creates a test admin user in DB and returns signed Bearer auth headers."""
    from app.db_repositories.user_repo import upsert_user
    from app.security.jwt_auth import create_access_token

    user = upsert_user(
        db=db_session,
        github_id=9001,
        username="test-admin",
        email="admin@example.local",
        name="Test Admin",
        role="admin",
    )
    token = create_access_token({"sub": str(user.id), "username": user.username, "role": user.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def auth_client(admin_headers) -> TestClient:
    """FastAPI TestClient pre-configured with a real signed admin JWT header."""
    c = TestClient(fastapi_app)
    c.headers.update(admin_headers)
    return c


@pytest.fixture
def dummy_secret() -> str:
    """Dummy webhook secret matching os.environ."""
    return "test-webhook-secret-abcde"
