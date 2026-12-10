"""
Shared pytest fixtures for Washroom Connect automated testing.
Creates an isolated temporary SQLite database per test function so
tests are repeatable and never pollute instance/washroom.db.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

# Ensure WashroomConnect root is importable
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app import create_app
from seed import seed_database

TEST_ADMIN_EMAIL = "test-admin@campus-demo.edu"
TEST_ADMIN_PASSWORD = "TestOnlyPassword#2026"


@pytest.fixture()
def app(tmp_path):
    db_file = str(tmp_path / "test_washroom.db")
    seed_database(
        db_path=db_file,
        admin_email=TEST_ADMIN_EMAIL,
        admin_password=TEST_ADMIN_PASSWORD,
        interactive=False,
    )
    flask_app = create_app("testing", db_path_override=db_file)
    return flask_app


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def csrf_headers(client):
    """Fetch a valid session CSRF token for state-changing test requests."""
    res = client.get("/api/auth/csrf-token")
    token = res.get_json()["csrf_token"]
    return {"X-CSRF-Token": token}


@pytest.fixture()
def admin_client(app):
    """Authenticated administrator Flask test client with rotated CSRF header helper."""
    c = app.test_client()
    token = c.get("/api/auth/csrf-token").get_json()["csrf_token"]
    login_res = c.post(
        "/api/auth/login",
        json={"email": TEST_ADMIN_EMAIL, "password": TEST_ADMIN_PASSWORD},
        headers={"X-CSRF-Token": token},
    )
    assert login_res.status_code == 200
    rotated_token = login_res.get_json()["csrf_token"]
    assert rotated_token and rotated_token != token
    return c, {"X-CSRF-Token": rotated_token}
