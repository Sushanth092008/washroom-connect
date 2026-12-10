"""
Automated tests for Administrator Authentication, RBAC, Session/CSRF rotation,
HTML route protection, strict input validation, and safe production startup.
Covers Scenarios 12, 13, 18 and Phase 1 reliability hardening.
"""

import pytest

from tests.conftest import TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD


def test_admin_login_success_rotates_csrf_and_logout(client, csrf_headers):
    old_token = csrf_headers["X-CSRF-Token"]
    res = client.post(
        "/api/auth/login",
        json={"email": TEST_ADMIN_EMAIL, "password": TEST_ADMIN_PASSWORD},
        headers=csrf_headers,
    )
    assert res.status_code == 200
    body = res.get_json()
    assert body["user"]["role"] == "admin"
    new_token = body["csrf_token"]
    assert new_token and new_token != old_token

    me_res = client.get("/api/auth/me")
    assert me_res.get_json()["user"]["email"] == TEST_ADMIN_EMAIL

    # Pre-login CSRF token must be rejected after session rotation
    stale_logout = client.post("/api/auth/logout", headers={"X-CSRF-Token": old_token})
    assert stale_logout.status_code == 403

    logout_res = client.post("/api/auth/logout", headers={"X-CSRF-Token": new_token})
    assert logout_res.status_code == 200
    assert client.get("/api/auth/me").get_json()["user"] is None


def test_admin_login_rejects_invalid_credentials(client, csrf_headers):
    res = client.post(
        "/api/auth/login",
        json={"email": TEST_ADMIN_EMAIL, "password": "WrongPassword999"},
        headers=csrf_headers,
    )
    assert res.status_code == 401
    assert "Invalid" in res.get_json()["error"]


def test_students_cannot_access_admin_routes(client, csrf_headers):
    assert client.get("/api/admin/stats").status_code == 401
    assert client.get("/api/admin/complaints").status_code == 401
    assert (
        client.patch(
            "/api/admin/complaints/WC-2026-1001",
            json={"status": "Resolved"},
            headers=csrf_headers,
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/admin/washrooms",
            json={"washroom_code": "WR-X-999"},
            headers=csrf_headers,
        ).status_code
        == 401
    )


def test_admin_html_page_requires_server_side_session(client, admin_client):
    unauth = client.get("/admin", follow_redirects=False)
    assert unauth.status_code == 302
    assert "/login" in unauth.headers.get("Location", "")

    auth_client, _ = admin_client
    authorized = auth_client.get("/admin", follow_redirects=False)
    assert authorized.status_code == 200


def test_csrf_protection_blocks_missing_token(client):
    res = client.post(
        "/api/auth/login",
        json={"email": TEST_ADMIN_EMAIL, "password": TEST_ADMIN_PASSWORD},
    )
    assert res.status_code == 403


def test_auth_rejects_malformed_json_and_null_credentials(client, csrf_headers):
    malformed = client.post(
        "/api/auth/login",
        data="{invalid-json",
        content_type="application/json",
        headers=csrf_headers,
    )
    assert malformed.status_code == 400
    assert "error" in malformed.get_json()

    non_object = client.post(
        "/api/auth/login",
        data="[1, 2, 3]",
        content_type="application/json",
        headers=csrf_headers,
    )
    assert non_object.status_code == 400

    null_fields = client.post(
        "/api/auth/login",
        json={"email": None, "password": None},
        headers=csrf_headers,
    )
    assert null_fields.status_code == 400


def test_bootstrap_status_and_setup_admin_locked_when_admin_exists(client, csrf_headers):
    status_res = client.get("/api/auth/bootstrap-status")
    assert status_res.status_code == 200
    data = status_res.get_json()
    assert data["needsSetup"] is False
    assert "password" not in data
    assert "password_hash" not in data

    setup_res = client.post(
        "/api/auth/setup-admin",
        json={
            "name": "Unauthorized Setup",
            "email": "attacker@example.com",
            "password": "AnotherPassword123",
        },
        headers=csrf_headers,
    )
    assert setup_res.status_code == 403


def test_env_admin_email_and_password_override(app):
    app.config["ADMIN_EMAIL"] = "env-admin@campus-demo.edu"
    app.config["ADMIN_PASSWORD"] = "EnvOverridePass#2026"
    c = app.test_client()
    token = c.get("/api/auth/csrf-token").get_json()["csrf_token"]
    headers = {"X-CSRF-Token": token}

    status = c.get("/api/auth/bootstrap-status").get_json()
    assert status["envConfigured"] is True
    assert status["needsSetup"] is False
    assert status["defaultEmail"] == "env-admin@campus-demo.edu"

    bad = c.post(
        "/api/auth/login",
        json={"email": "env-admin@campus-demo.edu", "password": "WrongPassword"},
        headers=headers,
    )
    assert bad.status_code == 401

    ok = c.post(
        "/api/auth/login",
        json={"email": "env-admin@campus-demo.edu", "password": "EnvOverridePass#2026"},
        headers=headers,
    )
    assert ok.status_code == 200
    assert ok.get_json()["user"]["email"] == "env-admin@campus-demo.edu"
    assert ok.get_json()["csrf_token"] != token


def test_first_run_setup_hashes_password_rotates_csrf_and_locks(tmp_path):
    from app import create_app
    from database import get_db_connection

    db_file = str(tmp_path / "fresh_auth.db")
    fresh_app = create_app("testing", db_path_override=db_file)
    c = fresh_app.test_client()
    token = c.get("/api/auth/csrf-token").get_json()["csrf_token"]
    headers = {"X-CSRF-Token": token}

    # Before setup: needsSetup is True and no sensitive fields returned
    bs_before = c.get("/api/auth/bootstrap-status").get_json()
    assert bs_before["needsSetup"] is True
    assert "password" not in bs_before

    # Weak password rejected
    weak = c.post(
        "/api/auth/setup-admin",
        json={"name": "Admin", "email": "first@campus-demo.edu", "password": "short"},
        headers=headers,
    )
    assert weak.status_code == 400

    # Valid first-run setup succeeds and rotates CSRF token
    created = c.post(
        "/api/auth/setup-admin",
        json={
            "name": "Campus Facility Admin",
            "email": "first@campus-demo.edu",
            "password": "FirstRunSecure#2026",
        },
        headers=headers,
    )
    assert created.status_code == 201
    body = created.get_json()
    assert "password_hash" not in body["user"]
    rotated_token = body["csrf_token"]
    assert rotated_token and rotated_token != token

    # Confirm password is stored salted/hashed in SQLite, never plaintext
    conn = get_db_connection(db_file)
    row = conn.execute(
        "SELECT password_hash FROM users WHERE email = ?", ("first@campus-demo.edu",)
    ).fetchone()
    conn.close()
    assert row is not None
    assert row["password_hash"] != "FirstRunSecure#2026"
    assert "FirstRunSecure#2026" not in row["password_hash"]

    # Setup is now permanently locked (even with the new rotated CSRF token)
    bs_after = c.get("/api/auth/bootstrap-status").get_json()
    assert bs_after["needsSetup"] is False
    second = c.post(
        "/api/auth/setup-admin",
        json={
            "name": "Second Admin",
            "email": "second@campus-demo.edu",
            "password": "SecondAttempt#2026",
        },
        headers={"X-CSRF-Token": rotated_token},
    )
    assert second.status_code == 403


def test_production_config_requires_secret_key_and_no_import_side_effects(monkeypatch, tmp_path):
    import app as app_module

    # Importing app must not instantiate a global app object at import time
    assert not hasattr(app_module, "app")

    monkeypatch.delenv("FLASK_SECRET_KEY", raising=False)
    with pytest.raises(RuntimeError, match="FLASK_SECRET_KEY"):
        app_module.create_app("production", db_path_override=str(tmp_path / "prod_fail.db"))

    monkeypatch.setenv("FLASK_SECRET_KEY", "short-key")
    with pytest.raises(RuntimeError, match="FLASK_SECRET_KEY"):
        app_module.create_app("production", db_path_override=str(tmp_path / "prod_short.db"))

    monkeypatch.setenv("FLASK_SECRET_KEY", "a-strong-production-secret-key-2026")
    prod_app = app_module.create_app("production", db_path_override=str(tmp_path / "prod_ok.db"))
    assert prod_app.config["SECRET_KEY"] == "a-strong-production-secret-key-2026"


