"""
Washroom Connect - Public Washroom Locator & Dashboard Stats Routes
-------------------------------------------------------------------
Handles Building -> Floor -> Washroom filtering, washroom details with
unresolved complaints, and live student dashboard statistics from SQLite.
"""

from __future__ import annotations

from flask import Blueprint, current_app, jsonify, request, session

from database import (
    compute_dashboard_stats,
    get_db_connection,
    serialize_washroom,
)

washrooms_bp = Blueprint("washrooms", __name__, url_prefix="/api")


@washrooms_bp.get("/dashboard/stats")
def dashboard_stats():
    """Return live campus statistics for the Student Dashboard."""
    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        return jsonify(compute_dashboard_stats(conn))
    finally:
        conn.close()


@washrooms_bp.get("/washrooms")
def list_washrooms():
    """List washrooms with optional building, floor, gender, and status filters."""
    building = request.args.get("building", "").strip()
    floor = request.args.get("floor", "").strip()
    gender = request.args.get("gender", "").strip()
    status = request.args.get("status", "").strip()
    include_inactive = (
        request.args.get("include_inactive", "").lower() == "true"
        and bool(session.get("admin_user"))
    )

    where_clauses: list[str] = []
    params: list[str] = []

    if not include_inactive:
        where_clauses.append("w.is_active = 1")
    if building:
        where_clauses.append("w.building = ?")
        params.append(building)
    if floor:
        where_clauses.append("w.floor = ?")
        params.append(floor)
    if gender:
        where_clauses.append("w.gender_category = ?")
        params.append(gender)
    if status:
        where_clauses.append("w.operational_status = ?")
        params.append(status)

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        rows = conn.execute(
            f"""
            SELECT
                w.*,
                (
                    SELECT COUNT(*) FROM complaints c
                    WHERE c.washroom_id = w.id
                      AND c.status IN ('Submitted', 'Under Review', 'In Progress')
                ) AS unresolved_count
            FROM washrooms w
            {where_sql}
            ORDER BY w.building ASC, w.floor ASC, w.washroom_code ASC
            """,
            params,
        ).fetchall()

        building_rows = conn.execute(
            "SELECT DISTINCT building FROM washrooms WHERE is_active = 1 ORDER BY building ASC"
        ).fetchall()

        if building:
            floor_rows = conn.execute(
                """
                SELECT DISTINCT floor FROM washrooms
                WHERE is_active = 1 AND building = ?
                ORDER BY floor ASC
                """,
                (building,),
            ).fetchall()
        else:
            floor_rows = conn.execute(
                "SELECT DISTINCT floor FROM washrooms WHERE is_active = 1 ORDER BY floor ASC"
            ).fetchall()

        return jsonify(
            {
                "washrooms": [serialize_washroom(r) for r in rows],
                "buildings": [r["building"] for r in building_rows],
                "floors": [r["floor"] for r in floor_rows],
            }
        )
    finally:
        conn.close()


@washrooms_bp.get("/washrooms/<int:washroom_id>")
def get_washroom_details(washroom_id: int):
    """Return individual washroom metadata, facilities, and unresolved complaints."""
    if washroom_id <= 0:
        return jsonify({"error": "Invalid washroom ID."}), 400

    conn = get_db_connection(current_app.config["DATABASE_PATH"])
    try:
        row = conn.execute(
            "SELECT * FROM washrooms WHERE id = ? AND is_active = 1",
            (washroom_id,),
        ).fetchone()

        if row is None:
            return jsonify({"error": "Washroom record not found."}), 404

        unresolved = conn.execute(
            """
            SELECT
                id, complaint_id, washroom_id, category, description,
                priority, status, admin_remarks, created_at, updated_at
            FROM complaints
            WHERE washroom_id = ?
              AND status IN ('Submitted', 'Under Review', 'In Progress')
            ORDER BY created_at DESC
            """,
            (washroom_id,),
        ).fetchall()

        return jsonify(
            {
                "washroom": serialize_washroom(row),
                "unresolved_complaints": [dict(c) for c in unresolved],
            }
        )
    finally:
        conn.close()
