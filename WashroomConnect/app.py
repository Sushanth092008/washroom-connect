"""
Washroom Connect - Main Python Flask Application Entry Point
------------------------------------------------------------
Serves all HTML5 student/admin views and modular REST API blueprints
backed by SQLite with Werkzeug password hashing, Flask sessions,
role-based access control, and CSRF protection.
"""

from __future__ import annotations

import hmac
import os
import secrets

from flask import Flask, jsonify, redirect, render_template, request, session, url_for

from config import CONFIG_MAP
from database import TEN_OBSERVATIONS, init_db
from routes.admin import admin_bp
from routes.auth import auth_bp
from routes.complaints import complaints_bp
from routes.washrooms import washrooms_bp


def ensure_csrf_token() -> str:
    """Create or return the per-session CSRF token."""
    token = session.get("csrf_token")
    if not token:
        token = secrets.token_hex(32)
        session["csrf_token"] = token
    return token


def create_app(config_name: str | None = None, db_path_override: str | None = None) -> Flask:
    """Application factory for local execution and pytest testing."""
    env_name = config_name or os.environ.get("FLASK_ENV", "development")
    config_cls = CONFIG_MAP.get(env_name, CONFIG_MAP["development"])

    app = Flask(__name__, template_folder="templates", static_folder="static")
    app.config.from_object(config_cls)

    if env_name == "production":
        env_secret = os.environ.get("FLASK_SECRET_KEY", "").strip()
        if len(env_secret) < 16:
            raise RuntimeError(
                "FLASK_SECRET_KEY environment variable must be set (at least 16 characters) in production mode."
            )
        app.config["SECRET_KEY"] = env_secret
    elif env_name != "testing":
        env_secret = os.environ.get("FLASK_SECRET_KEY", "").strip()
        if env_secret:
            app.config["SECRET_KEY"] = env_secret

    if env_name != "testing":
        app.config["ADMIN_EMAIL"] = (
            os.environ.get("ADMIN_EMAIL", "").strip() or "admin@campus-demo.edu"
        )
        app.config["ADMIN_PASSWORD"] = os.environ.get("ADMIN_PASSWORD", "").strip()

    if db_path_override:
        app.config["DATABASE_PATH"] = db_path_override

    # Ensure SQLite schema exists on startup
    init_db(app.config["DATABASE_PATH"])

    # Make CSRF token and observations available in all Jinja2 templates
    @app.context_processor
    def inject_template_globals():
        return {
            "csrf_token": ensure_csrf_token(),
            "ten_observations": TEN_OBSERVATIONS,
            "current_admin": session.get("admin_user"),
        }

    # Verify CSRF token on all state-changing API requests
    @app.before_request
    def verify_csrf_protection():
        if not app.config.get("CSRF_ENABLED", True):
            return None
        if request.path.startswith("/api/") and request.method in ("POST", "PUT", "PATCH", "DELETE"):
            expected = session.get("csrf_token", "")
            provided = request.headers.get("X-CSRF-Token", "")
            if not expected or not provided or not hmac.compare_digest(expected, provided):
                return jsonify({"error": "Invalid or missing CSRF security token."}), 403
        return None

    # Register modular API blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(washrooms_bp)
    app.register_blueprint(complaints_bp)
    app.register_blueprint(admin_bp)

    # ------------------------------------------------------------------
    # Frontend Page Routes (HTML5 Jinja2 Templates)
    # ------------------------------------------------------------------
    @app.get("/")
    def page_index():
        return render_template("index.html", active_page="index")

    @app.get("/dashboard")
    def page_dashboard():
        return render_template("dashboard.html", active_page="dashboard")

    @app.get("/locator")
    def page_locator():
        return render_template("locator.html", active_page="locator")

    @app.get("/washrooms/<int:washroom_id>")
    def page_washroom_details(washroom_id: int):
        return render_template("details.html", active_page="locator", washroom_id=washroom_id)

    @app.get("/report")
    def page_report():
        return render_template("report.html", active_page="report")

    @app.get("/tracking")
    def page_tracking():
        return render_template("tracking.html", active_page="tracking")

    @app.get("/login")
    def page_login():
        return render_template("login.html", active_page="admin")

    @app.get("/admin")
    def page_admin():
        admin_user = session.get("admin_user")
        if not admin_user or admin_user.get("role") != "admin":
            return redirect(url_for("page_login"))
        return render_template("admin.html", active_page="admin")

    @app.get("/api/health")
    def api_health():
        return jsonify({"status": "ok", "database": "sqlite", "runtime": "python-flask"})

    # Clean JSON error handlers for API routes
    @app.errorhandler(400)
    def handle_bad_request(err):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Invalid or malformed request."}), 400
        return "Bad Request", 400

    @app.errorhandler(404)
    def handle_not_found(err):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Requested resource not found."}), 404
        return render_template("index.html", active_page="index"), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(err):
        if request.path.startswith("/api/"):
            return jsonify({"error": "HTTP method not allowed for this endpoint."}), 405
        return "Method Not Allowed", 405

    @app.errorhandler(413)
    def handle_payload_too_large(err):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Request payload exceeds the maximum allowed size."}), 413
        return "Payload Too Large", 413

    @app.errorhandler(500)
    def handle_internal_error(err):
        if request.path.startswith("/api/"):
            return jsonify({"error": "An unexpected server error occurred."}), 500
        return "Internal Server Error", 500

    return app


if __name__ == "__main__":
    application = create_app()
    port = int(os.environ.get("PORT", "5000"))
    application.run(
        host="127.0.0.1",
        port=port,
        debug=application.config.get("DEBUG", True),
    )
