"""
Washroom Connect - Authentication & Authorization Routes
--------------------------------------------------------
Provides administrator login, logout, current user check, CSRF token
endpoint, one-time first-run admin setup, and the @admin_required RBAC
decorator protecting administrative endpoints.
"""

from __future__ import annotations

import functools
import hashlib
import hmac
import re
import secrets
import sqlite3

from flask import Blueprint, current_app, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash

from database import get_db_connection, utc_now_iso
from validation import ValidationError, parse_json_object, require_string

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _get_env_admin_config() -> tuple[str, str]:
    """Return configured (ADMIN_EMAIL, ADMIN_PASSWORD) from Flask app config."""
    email = str(current_app.config.get("ADMIN_EMAIL") or "admin@campus-demo.edu").strip().lower()
    password = str(current_app.config.get("ADMIN_PASSWORD") or "").strip()
    return email, password


def _establish_admin_session(admin_payload: dict) -> str:
    """Clear pre-existing session state, bind admin identity, and rotate CSRF token."""
    session.clear()
    session.permanent = True
    rotated_csrf = secrets.token_hex(32)
    session["csrf_token"] = rotated_csrf
    session["admin_user"] = admin_payload
    return rotated_csrf


def admin_required(view_func):
    """Decorator enforcing authenticated administrator role on protected routes."""

    @functools.wraps(view_func)
    def wrapped(*args, **kwargs):
        admin_user = session.get("admin_user")
        if not admin_user or admin_user.get("role") != "admin":
            return jsonify({"error": "Administrator authentication is required."}), 401
        return view_func(*args, **kwargs)

    return wrapped


@auth_bp.get("/csrf-token")
def get_csrf_token():
    """Return the active session CSRF token for Fetch API mutations."""
    token = session.get("csrf_token")
    if not token:
        token = secrets.token_hex(32)
        session["csrf_token"] = token
    return jsonify({"csrf_token": token})


@auth_bp.get("/bootstrap-status")
def bootstrap_status():
    """Check whether an administrator account is configured via env vars or SQLite."""
    env_email, env_password = _get_env_admin_config()
    env_configured = len(env_password) > 0

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        admin = conn.execute(
            "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
        ).fetchone()
        return jsonify(
            {
                "needsSetup": (not env_configured) and (admin is None),
                "defaultEmail": env_email,
                "envConfigured": env_configured,
            }
        )
    finally:
        conn.close()


@auth_bp.post("/setup-admin")
def setup_admin():
    """One-time first-run administrator creation if no env password or SQLite admin exists."""
    _, env_password = _get_env_admin_config()
    if len(env_password) > 0:
        return (
            jsonify(
                {"error": "Administrator account is already configured via environment variables."}
            ),
            403,
        )

    try:
        data = parse_json_object(request)
        name = require_string(data, "name", label="Administrator name", min_len=2, max_len=80)
        email = require_string(
            data, "email", label="Email address", min_len=3, max_len=254
        ).lower()
        password = require_string(
            data, "password", label="Password", min_len=8, max_len=128, strip=False
        )
    except ValidationError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    if not EMAIL_PATTERN.match(email):
        return jsonify({"error": "Please enter a valid email address."}), 400

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        conn.execute("BEGIN IMMEDIATE")
        existing = conn.execute(
            "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
        ).fetchone()
        if existing is not None:
            conn.rollback()
            return jsonify({"error": "Administrator account is already configured."}), 403

        password_hash = generate_password_hash(password)
        cur = conn.execute(
            """
            INSERT INTO users (name, email, password_hash, role, created_at)
            VALUES (?, ?, ?, 'admin', ?)
            """,
            (name, email, password_hash, utc_now_iso()),
        )
        conn.commit()

        admin_payload = {
            "id": int(cur.lastrowid),
            "name": name,
            "email": email,
            "role": "admin",
        }
        rotated_csrf = _establish_admin_session(admin_payload)
        return (
            jsonify(
                {
                    "message": "Administrator account created.",
                    "user": admin_payload,
                    "csrf_token": rotated_csrf,
                }
            ),
            201,
        )
    except sqlite3.IntegrityError:
        conn.rollback()
        return jsonify({"error": "An account with this email already exists."}), 409
    finally:
        conn.close()


@auth_bp.post("/login")
def login():
    """Authenticate an administrator via ADMIN_PASSWORD env override or Werkzeug SQLite hash."""
    try:
        data = parse_json_object(request)
        email = require_string(
            data, "email", label="Email", min_len=1, max_len=254
        ).lower()
        password = require_string(
            data, "password", label="Password", min_len=1, max_len=128, strip=False
        )
    except ValidationError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    # If ADMIN_PASSWORD is configured in environment variables, it takes precedence.
    env_email, env_password = _get_env_admin_config()
    if env_password:
        provided_digest = hashlib.sha256(password.encode("utf-8")).digest()
        expected_digest = hashlib.sha256(env_password.encode("utf-8")).digest()
        if email == env_email and hmac.compare_digest(provided_digest, expected_digest):
            admin_payload = {
                "id": 0,
                "name": "Campus Facility Admin",
                "email": env_email,
                "role": "admin",
            }
            rotated_csrf = _establish_admin_session(admin_payload)
            return jsonify(
                {
                    "message": "Signed in successfully.",
                    "user": admin_payload,
                    "csrf_token": rotated_csrf,
                }
            )
        return jsonify({"error": "Invalid administrator credentials."}), 401

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        user_row = conn.execute(
            """
            SELECT id, name, email, password_hash, role
            FROM users
            WHERE LOWER(email) = ? AND role = 'admin'
            """,
            (email,),
        ).fetchone()

        if user_row is None or not check_password_hash(user_row["password_hash"], password):
            return jsonify({"error": "Invalid administrator credentials."}), 401

        admin_payload = {
            "id": user_row["id"],
            "name": user_row["name"],
            "email": user_row["email"],
            "role": user_row["role"],
        }
        rotated_csrf = _establish_admin_session(admin_payload)
        return jsonify(
            {
                "message": "Signed in successfully.",
                "user": admin_payload,
                "csrf_token": rotated_csrf,
            }
        )
    finally:
        conn.close()


@auth_bp.post("/logout")
def logout():
    """Clear the administrator session and rotate the CSRF token."""
    session.clear()
    session["csrf_token"] = secrets.token_hex(32)
    return jsonify({"message": "Signed out successfully."})


@auth_bp.get("/me")
def current_user():
    """Return the currently authenticated administrator, or null."""
    return jsonify({"user": session.get("admin_user")})
