import importlib
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


@pytest.fixture
def server(tmp_path, monkeypatch):
    """A freshly imported server backed by an empty temporary database."""
    monkeypatch.setenv("FLASK_SECRET_KEY", "test-key")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path}/test.db")
    sys.modules.pop("server", None)
    return importlib.import_module("server")


@pytest.fixture
def client(server):
    return server.app.test_client()
