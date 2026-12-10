"""
Washroom Connect - Production WSGI Entry Point
----------------------------------------------
Use this module with production WSGI servers such as Gunicorn or Waitress
(e.g., `waitress-serve --port=5000 wsgi:app` or `gunicorn wsgi:app`),
avoiding import-time database creation when importing `app.py` in tests.
"""

from __future__ import annotations

from app import create_app

app = create_app()
