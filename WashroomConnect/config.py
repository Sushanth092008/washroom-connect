"""
Washroom Connect - Application Configuration
------------------------------------------
Beginner-friendly Flask configuration supporting Development, Testing,
and Production modes via environment variables.
"""

import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
INSTANCE_DIR = BASE_DIR / "instance"


class BaseConfig:
    """Shared settings across all environments."""

    SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "").strip()
    DATABASE_PATH = str(INSTANCE_DIR / "washroom.db")

    # Secure session cookie defaults
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.environ.get("FLASK_COOKIE_SECURE", "false").lower() == "true"
    PERMANENT_SESSION_LIFETIME = 60 * 60 * 8  # 8 hours

    # CSRF protection enabled by default
    CSRF_ENABLED = True

    # Maximum JSON request body size (256 KB)
    MAX_CONTENT_LENGTH = 256 * 1024

    # Administrator credentials loaded from environment variables (never hardcoded)
    ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "").strip() or "admin@campus-demo.edu"
    ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "").strip()


class DevelopmentConfig(BaseConfig):
    """Local Visual Studio Code development configuration."""

    DEBUG = True
    SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "").strip() or secrets.token_hex(32)


class TestingConfig(BaseConfig):
    """Isolated configuration used by pytest."""

    TESTING = True
    DEBUG = False
    CSRF_ENABLED = True
    SECRET_KEY = "washroom-connect-testing-secret-key"
    # Isolate pytest from any ADMIN_PASSWORD exported in the developer's shell
    ADMIN_PASSWORD = ""


class ProductionConfig(BaseConfig):
    """Hardened production settings (requires FLASK_SECRET_KEY in environment)."""

    DEBUG = False
    SESSION_COOKIE_SECURE = True
    SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "").strip()


CONFIG_MAP = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}
