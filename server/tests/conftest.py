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
    sys.modules.pop("server", None)
    yield importlib.import_module("server")

    with psycopg.connect(BASE_URL, autocommit=True) as conn:
        conn.execute(f"DROP SCHEMA {schema} CASCADE")


@pytest.fixture
def client(server):
    return server.app.test_client()
