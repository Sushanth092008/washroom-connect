"""
Washroom Connect - Student Issue Reporting & Complaint Tracking Routes
----------------------------------------------------------------------
Supports all ten predefined problem observations, automatic safety
priority flagging (Slippery Floors & Malfunctioning Door Locks), unique
complaint ID generation, SQLite persistence, and full status tracking.
"""

from __future__ import annotations

import re
import sqlite3

from flask import Blueprint, current_app, jsonify, request

from database import (
    ALLOWED_CATEGORIES,
    ALLOWED_PRIORITIES,
    TEN_OBSERVATIONS,
    generate_unique_complaint_id,
    get_db_connection,
    utc_now_iso,
)
from validation import (
    ValidationError,
    parse_json_object,
    require_positive_int,
    require_string,
)

complaints_bp = Blueprint("complaints", __name__, url_prefix="/api")

COMPLAINT_ID_PATTERN = re.compile(r"^WC-\d{4}-\d{4,6}$")


@complaints_bp.get("/categories")
def list_categories():
    """Return all ten predefined maintenance issue categories."""
    return jsonify({"categories": TEN_OBSERVATIONS})


@complaints_bp.post("/complaints")
def submit_complaint():
    """Validate and save a new maintenance complaint to SQLite."""
    try:
        data = parse_json_object(request)
        reporter_name = require_string(
            data, "reporter_name", label="Display name", min_len=2, max_len=80
        )
        washroom_id = require_positive_int(data, "washroom_id", label="Washroom ID")
        category = require_string(data, "category", label="Issue category", min_len=1, max_len=120)
        description = require_string(
            data, "description", label="Description", min_len=10, max_len=1000
        )
        priority = require_string(data, "priority", label="Priority", min_len=1, max_len=32)
    except ValidationError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    if category not in ALLOWED_CATEGORIES:
        return jsonify({"error": "Please choose one of the ten supported issue categories."}), 400
    if priority not in ALLOWED_PRIORITIES:
        return jsonify({"error": "Invalid priority level."}), 400

    # Automatic safety elevation for Categories 4 and 8
    if category in ("Slippery Floors", "Malfunctioning Door Locks") and priority in ("Low", "Medium"):
        priority = "High"

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        washroom = conn.execute(
            "SELECT id, washroom_code, washroom_name, building, floor, block FROM washrooms WHERE id = ? AND is_active = 1",
            (washroom_id,),
        ).fetchone()
        if washroom is None:
            return jsonify({"error": "Selected washroom does not exist or is inactive."}), 404

        complaint_id = generate_unique_complaint_id(conn)
        now = utc_now_iso()

        conn.execute(
            """
            INSERT INTO complaints (
                complaint_id, user_id, reporter_name, washroom_id, category,
                description, priority, status, admin_remarks, created_at, updated_at
            ) VALUES (?, NULL, ?, ?, ?, ?, ?, 'Submitted', '', ?, ?)
            """,
            (complaint_id, reporter_name, washroom_id, category, description, priority, now, now),
        )

        if category == "Slippery Floors":
            initial_remark = "Complaint submitted and automatically flagged as High priority safety hazard."
        elif category == "Malfunctioning Door Locks":
            initial_remark = "Complaint submitted and flagged as Safety & Privacy concern."
        else:
            initial_remark = "Complaint submitted via Washroom Connect."

        conn.execute(
            """
            INSERT INTO complaint_history (
                complaint_id, previous_status, new_status, remarks, updated_by, created_at
            ) VALUES (?, NULL, 'Submitted', ?, 'Student Portal', ?)
            """,
            (complaint_id, initial_remark, now),
        )
        conn.commit()

        created = conn.execute(
            """
            SELECT
                c.id, c.complaint_id, c.washroom_id, c.category, c.description,
                c.priority, c.status, c.admin_remarks, c.created_at, c.updated_at,
                w.washroom_code, w.washroom_name, w.building, w.floor, w.block
            FROM complaints c
            INNER JOIN washrooms w ON c.washroom_id = w.id
            WHERE c.complaint_id = ?
            """,
            (complaint_id,),
        ).fetchone()

        return (
            jsonify(
                {
                    "message": "Maintenance issue submitted successfully.",
                    "complaint": dict(created),
                }
            ),
            201,
        )
    except sqlite3.IntegrityError as exc:
        conn.rollback()
        err_text = str(exc).upper()
        if "UNIQUE" in err_text:
            return jsonify({"error": "A complaint conflict occurred. Please retry submission."}), 409
        return jsonify({"error": "Invalid complaint data or washroom reference."}), 400
    finally:
        conn.close()


@complaints_bp.get("/complaints/<string:complaint_id>")
def track_complaint(complaint_id: str):
    """Retrieve a complaint and its full chronological status history by unique ID."""
    normalized = complaint_id.strip().upper()
    if not COMPLAINT_ID_PATTERN.match(normalized):
        return jsonify({"error": "Complaint ID format should look like WC-2026-1001."}), 400

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        row = conn.execute(
            """
            SELECT
                c.id, c.complaint_id, c.washroom_id, c.category, c.description,
                c.priority, c.status, c.admin_remarks, c.created_at, c.updated_at,
                w.washroom_code, w.washroom_name, w.building, w.floor, w.block
            FROM complaints c
            INNER JOIN washrooms w ON c.washroom_id = w.id
            WHERE UPPER(c.complaint_id) = ?
            """,
            (normalized,),
        ).fetchone()

        if row is None:
            return jsonify({"error": f"No complaint found with ID {normalized}."}), 404

        history_rows = conn.execute(
            """
            SELECT id, complaint_id, previous_status, new_status, remarks, updated_by, created_at
            FROM complaint_history
            WHERE UPPER(complaint_id) = ?
            ORDER BY created_at ASC, id ASC
            """,
            (normalized,),
        ).fetchall()

        payload = dict(row)
        payload["history"] = [dict(h) for h in history_rows]
        return jsonify({"complaint": payload})
    finally:
        conn.close()
