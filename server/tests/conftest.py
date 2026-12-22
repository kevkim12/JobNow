import importlib
import os
import sys
import uuid
from pathlib import Path
from urllib.parse import quote

import psycopg
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

BASE_URL = os.getenv("TEST_DATABASE_URL", "postgresql://localhost/jobnow")


@pytest.fixture
def server(monkeypatch):
    """A freshly imported server using its own empty, temporary schema."""
    schema = f"test_{uuid.uuid4().hex}"
    with psycopg.connect(BASE_URL, autocommit=True) as conn:
        conn.execute(f"CREATE SCHEMA {schema}")

    separator = "&" if "?" in BASE_URL else "?"
    options = quote(f"-csearch_path={schema}")
    monkeypatch.setenv("FLASK_SECRET_KEY", "test-key")
    monkeypatch.setenv("DATABASE_URL", f"{BASE_URL}{separator}options={options}")
    # Set to empty, not removed, so that a developer's .env cannot fill them in.
    for name in ("RAPIDAPI_KEY", "SMTP_HOST", "TRUST_PROXY", "MAIL_TO_LOG"):
        monkeypatch.setenv(name, "")
    sys.modules.pop("server", None)
    yield importlib.import_module("server")

    with psycopg.connect(BASE_URL, autocommit=True) as conn:
        conn.execute(f"DROP SCHEMA {schema} CASCADE")


@pytest.fixture
def client(server):
    return server.app.test_client()


@pytest.fixture
def account(client):
    """Sign up and log in, returning the request headers for that user."""

    def create(name="Tess", password="Test-pass1!"):
        email = f"{name.lower()}@example.test"
        client.post("/signup", json={"name": name, "email": email, "password": password})
        token = client.post("/login", json={"email": email, "password": password}).json["token"]
        return {"Authorization": f"Bearer {token}"}

    return create
