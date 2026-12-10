"""
Washroom Connect - Protected Administrator Routes
-------------------------------------------------
All routes in this blueprint require an authenticated administrator session
via @admin_required. Supports complaint filtering, status/priority/remark
updates with audit history, and full washroom record CRUD management.
"""

from __future__ import annotations

import json
import sqlite3

from flask import Blueprint, current_app, jsonify, request, session

from database import (
    ALLOWED_OPERATIONAL_STATUSES,
    ALLOWED_PRIORITIES,
    ALLOWED_STATUSES,
    compute_dashboard_stats,
    get_db_connection,
    serialize_washroom,
    utc_now_iso,
)
from routes.auth import admin_required
from validation import (
    MAX_ADMIN_REMARKS_LENGTH,
    WASHROOM_MAX_LENGTHS,
    ValidationError,
    optional_string,
    parse_json_object,
    require_active_flag,
    require_string,
    validate_facilities,
    validate_washroom_code,
)

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


def _validate_washroom_fields(data: dict, *, require_code: bool) -> dict:
    """Validate washroom fields with strict types, max lengths, and structured facilities."""
    result: dict = {}
    if require_code:
        result["washroom_code"] = validate_washroom_code(data)

    result["washroom_name"] = require_string(
        data,
        "washroom_name",
        label="Washroom name",
        min_len=2,
        max_len=WASHROOM_MAX_LENGTHS["washroom_name"],
    )
    result["building"] = require_string(
        data,
        "building",
        label="Building",
        min_len=2,
        max_len=WASHROOM_MAX_LENGTHS["building"],
    )
    result["floor"] = require_string(
        data,
        "floor",
        label="Floor",
        min_len=1,
        max_len=WASHROOM_MAX_LENGTHS["floor"],
    )
    result["block"] = require_string(
        data,
        "block",
        label="Block / Wing",
        min_len=1,
        max_len=WASHROOM_MAX_LENGTHS["block"],
    )
    result["gender_category"] = require_string(
        data,
        "gender_category",
        label="Gender category",
        min_len=2,
        max_len=WASHROOM_MAX_LENGTHS["gender_category"],
    )
    result["accessibility"] = require_string(
        data,
        "accessibility",
        label="Accessibility",
        min_len=2,
        max_len=WASHROOM_MAX_LENGTHS["accessibility"],
    )
    result["operational_status"] = optional_string(
        data,
        "operational_status",
        label="Operational status",
        default="Operational",
        min_len=1,
        max_len=60,
    )
    if result["operational_status"] not in ALLOWED_OPERATIONAL_STATUSES:
        raise ValidationError("Invalid operational status.")

    result["maintenance_notes"] = optional_string(
        data,
        "maintenance_notes",
        label="Maintenance notes",
        default="",
        max_len=WASHROOM_MAX_LENGTHS["maintenance_notes"],
    )
    result["facilities"] = validate_facilities(data, "facilities")
    return result


@admin_bp.get("/stats")
@admin_required
def admin_stats():
    """Return full administrative KPI statistics from SQLite."""
    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        return jsonify(compute_dashboard_stats(conn))
    finally:
        conn.close()


@admin_bp.get("/complaints")
@admin_required
def list_admin_complaints():
    """Search and filter all complaints across buildings, floors, categories, status, and priority."""
    search = request.args.get("search", "").strip()
    building = request.args.get("building", "").strip()
    floor = request.args.get("floor", "").strip()
    category = request.args.get("category", "").strip()
    status = request.args.get("status", "").strip()
    priority = request.args.get("priority", "").strip()

    where_clauses: list[str] = []
    params: list[str] = []

    if search:
        where_clauses.append(
            "(UPPER(c.complaint_id) LIKE ? OR LOWER(w.washroom_name) LIKE ? OR LOWER(c.description) LIKE ?)"
        )
        params.extend([f"%{search.upper()}%", f"%{search.lower()}%", f"%{search.lower()}%"])
    if building:
        where_clauses.append("w.building = ?")
        params.append(building)
    if floor:
        where_clauses.append("w.floor = ?")
        params.append(floor)
    if category:
        where_clauses.append("c.category = ?")
        params.append(category)
    if status:
        where_clauses.append("c.status = ?")
        params.append(status)
    if priority:
        where_clauses.append("c.priority = ?")
        params.append(priority)

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        rows = conn.execute(
            f"""
            SELECT
                c.*, w.washroom_code, w.washroom_name, w.building, w.floor, w.block
            FROM complaints c
            INNER JOIN washrooms w ON c.washroom_id = w.id
            {where_sql}
            ORDER BY
                CASE c.priority
                    WHEN 'Critical' THEN 1
                    WHEN 'High' THEN 2
                    WHEN 'Medium' THEN 3
                    ELSE 4
                END ASC,
                c.created_at DESC
            """,
            params,
        ).fetchall()

        results = []
        for row in rows:
            item = dict(row)
            hist_rows = conn.execute(
                """
                SELECT id, complaint_id, previous_status, new_status, remarks, updated_by, created_at
                FROM complaint_history
                WHERE complaint_id = ?
                ORDER BY created_at ASC, id ASC
                """,
                (item["complaint_id"],),
            ).fetchall()
            item["history"] = [dict(h) for h in hist_rows]
            results.append(item)

        return jsonify({"complaints": results, "total": len(results)})
    finally:
        conn.close()


@admin_bp.patch("/complaints/<string:complaint_id>")
@admin_required
def update_complaint(complaint_id: str):
    """Update complaint status, priority, and maintenance remarks with history logging."""
    normalized = complaint_id.strip().upper()
    try:
        data = parse_json_object(request)
    except ValidationError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    admin_user = session.get("admin_user", {})
    admin_name = admin_user.get("name", "Campus Facility Admin")

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        existing = conn.execute(
            "SELECT * FROM complaints WHERE UPPER(complaint_id) = ?",
            (normalized,),
        ).fetchone()
        if existing is None:
            return jsonify({"error": "Complaint not found."}), 404

        try:
            next_status = optional_string(
                data,
                "status",
                label="Status",
                default=existing["status"],
                min_len=1,
                max_len=32,
            )
            next_priority = optional_string(
                data,
                "priority",
                label="Priority",
                default=existing["priority"],
                min_len=1,
                max_len=32,
            )
            next_remarks = optional_string(
                data,
                "admin_remarks",
                label="Admin remarks",
                default=existing["admin_remarks"],
                max_len=MAX_ADMIN_REMARKS_LENGTH,
            )
        except ValidationError as exc:
            return jsonify({"error": exc.message}), exc.status_code

        if next_status not in ALLOWED_STATUSES:
            return jsonify({"error": "Invalid complaint status."}), 400
        if next_priority not in ALLOWED_PRIORITIES:
            return jsonify({"error": "Invalid priority level."}), 400

        now = utc_now_iso()
        conn.execute(
            """
            UPDATE complaints
            SET status = ?, priority = ?, admin_remarks = ?, updated_at = ?
            WHERE complaint_id = ?
            """,
            (next_status, next_priority, next_remarks, now, existing["complaint_id"]),
        )

        if (
            next_status != existing["status"]
            or next_priority != existing["priority"]
            or next_remarks != existing["admin_remarks"]
        ):
            history_note = (
                next_remarks
                or f"Updated status to {next_status} (Priority: {next_priority})."
            )
            conn.execute(
                """
                INSERT INTO complaint_history (
                    complaint_id, previous_status, new_status, remarks, updated_by, created_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    existing["complaint_id"],
                    existing["status"],
                    next_status,
                    history_note,
                    admin_name,
                    now,
                ),
            )
        conn.commit()

        updated = conn.execute(
            """
            SELECT c.*, w.washroom_code, w.washroom_name, w.building, w.floor, w.block
            FROM complaints c
            INNER JOIN washrooms w ON c.washroom_id = w.id
            WHERE c.complaint_id = ?
            """,
            (existing["complaint_id"],),
        ).fetchone()

        history = conn.execute(
            """
            SELECT id, complaint_id, previous_status, new_status, remarks, updated_by, created_at
            FROM complaint_history
            WHERE complaint_id = ?
            ORDER BY created_at ASC, id ASC
            """,
            (existing["complaint_id"],),
        ).fetchall()

        payload = dict(updated)
        payload["history"] = [dict(h) for h in history]
        return jsonify({"message": "Complaint updated successfully.", "complaint": payload})
    except sqlite3.IntegrityError:
        conn.rollback()
        return jsonify({"error": "Complaint update violated a database constraint."}), 400
    finally:
        conn.close()


@admin_bp.post("/washrooms")
@admin_required
def create_washroom():
    """Add a new washroom record with strict validation and duplicate prevention."""
    try:
        data = parse_json_object(request)
        fields = _validate_washroom_fields(data, require_code=True)
    except ValidationError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        dup = conn.execute(
            """
            SELECT id FROM washrooms
            WHERE UPPER(washroom_code) = ?
               OR (LOWER(washroom_name) = ? AND LOWER(building) = ? AND LOWER(floor) = ?)
            """,
            (
                fields["washroom_code"],
                fields["washroom_name"].lower(),
                fields["building"].lower(),
                fields["floor"].lower(),
            ),
        ).fetchone()
        if dup is not None:
            return jsonify({"error": "A washroom with this code or location name already exists."}), 409

        now = utc_now_iso()
        cur = conn.execute(
            """
            INSERT INTO washrooms (
                washroom_code, washroom_name, building, floor, block,
                gender_category, accessibility, facilities, operational_status,
                maintenance_notes, is_active, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
            """,
            (
                fields["washroom_code"],
                fields["washroom_name"],
                fields["building"],
                fields["floor"],
                fields["block"],
                fields["gender_category"],
                fields["accessibility"],
                json.dumps(fields["facilities"]),
                fields["operational_status"],
                fields["maintenance_notes"],
                now,
                now,
            ),
        )
        conn.commit()
        created = conn.execute(
            "SELECT * FROM washrooms WHERE id = ?", (cur.lastrowid,)
        ).fetchone()
        return (
            jsonify(
                {
                    "message": "Washroom record created successfully.",
                    "washroom": serialize_washroom(created),
                }
            ),
            201,
        )
    except sqlite3.IntegrityError as exc:
        conn.rollback()
        if "UNIQUE" in str(exc).upper():
            return jsonify({"error": "A washroom with this code or location name already exists."}), 409
        return jsonify({"error": "Washroom record violated a database constraint."}), 400
    finally:
        conn.close()


@admin_bp.put("/washrooms/<int:washroom_id>")
@admin_required
def update_washroom(washroom_id: int):
    """Update an existing washroom record in SQLite."""
    if washroom_id <= 0:
        return jsonify({"error": "Invalid washroom ID."}), 400

    try:
        data = parse_json_object(request)
        fields = _validate_washroom_fields(data, require_code=False)
    except ValidationError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        existing = conn.execute("SELECT id FROM washrooms WHERE id = ?", (washroom_id,)).fetchone()
        if existing is None:
            return jsonify({"error": "Washroom record not found."}), 404

        dup = conn.execute(
            """
            SELECT id FROM washrooms
            WHERE id != ? AND LOWER(washroom_name) = ? AND LOWER(building) = ? AND LOWER(floor) = ?
            """,
            (
                washroom_id,
                fields["washroom_name"].lower(),
                fields["building"].lower(),
                fields["floor"].lower(),
            ),
        ).fetchone()
        if dup is not None:
            return jsonify({"error": "Another washroom already uses that name on this floor."}), 409

        conn.execute(
            """
            UPDATE washrooms
            SET washroom_name = ?, building = ?, floor = ?, block = ?,
                gender_category = ?, accessibility = ?, facilities = ?,
                operational_status = ?, maintenance_notes = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                fields["washroom_name"],
                fields["building"],
                fields["floor"],
                fields["block"],
                fields["gender_category"],
                fields["accessibility"],
                json.dumps(fields["facilities"]),
                fields["operational_status"],
                fields["maintenance_notes"],
                utc_now_iso(),
                washroom_id,
            ),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM washrooms WHERE id = ?", (washroom_id,)).fetchone()
        return jsonify(
            {
                "message": "Washroom record updated.",
                "washroom": serialize_washroom(updated),
            }
        )
    except sqlite3.IntegrityError as exc:
        conn.rollback()
        if "UNIQUE" in str(exc).upper():
            return jsonify({"error": "Another washroom already uses that code or location name."}), 409
        return jsonify({"error": "Washroom update violated a database constraint."}), 400
    finally:
        conn.close()


@admin_bp.patch("/washrooms/<int:washroom_id>/status")
@admin_required
def toggle_washroom_status(washroom_id: int):
    """Deactivate or reactivate a washroom record."""
    if washroom_id <= 0:
        return jsonify({"error": "Invalid washroom ID."}), 400

    try:
        data = parse_json_object(request)
        is_active = require_active_flag(data, "is_active")
    except ValidationError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        cur = conn.execute(
            """
            UPDATE washrooms
            SET is_active = ?,
                operational_status = CASE WHEN ? = 0 THEN 'Inactive' ELSE 'Operational' END,
                updated_at = ?
            WHERE id = ?
            """,
            (is_active, is_active, utc_now_iso(), washroom_id),
        )
        conn.commit()
        if cur.rowcount == 0:
            return jsonify({"error": "Washroom record not found."}), 404

        updated = conn.execute("SELECT * FROM washrooms WHERE id = ?", (washroom_id,)).fetchone()
        return jsonify(
            {
                "message": "Washroom reactivated." if is_active else "Washroom deactivated.",
                "washroom": serialize_washroom(updated),
            }
        )
    except sqlite3.IntegrityError:
        conn.rollback()
        return jsonify({"error": "Unable to update washroom status due to a database constraint."}), 400
    finally:
        conn.close()
