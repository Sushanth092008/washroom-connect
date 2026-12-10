"""
Washroom Connect - SQLite Database Layer
----------------------------------------
Handles SQLite connections, foreign-key enforcement, schema creation,
canonical issue categories (all ten campus problem observations), and
safe parameterized database queries.
"""

from __future__ import annotations

import json
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

# Canonical Ten Problem Observations (do not rename or merge)
TEN_OBSERVATIONS: list[dict[str, Any]] = [
    {
        "id": 1,
        "name": "Old Washroom Fixtures",
        "description": "Outdated, loose, rusted, or damaged taps, washbasins, and plumbing fixtures.",
        "suggested_priority": "Medium",
        "is_primary_observation": False,
        "is_safety_concern": False,
    },
    {
        "id": 2,
        "name": "No Jet Sprays",
        "description": "Missing, leaking, or non-functional jet spray units inside washroom cubicles.",
        "suggested_priority": "Medium",
        "is_primary_observation": False,
        "is_safety_concern": False,
    },
    {
        "id": 3,
        "name": "No Mirrors",
        "description": "Missing, cracked, or severely damaged washroom mirrors above sinks.",
        "suggested_priority": "Low",
        "is_primary_observation": False,
        "is_safety_concern": False,
    },
    {
        "id": 4,
        "name": "Malfunctioning Door Locks",
        "description": "Broken, jammed, or missing cubicle and entrance door latches affecting safety and privacy.",
        "suggested_priority": "Critical",
        "is_primary_observation": False,
        "is_safety_concern": True,
    },
    {
        "id": 5,
        "name": "Empty or Non-Functional Soap Dispensers",
        "description": "Empty liquid soap dispensers or jammed, leaking, or broken pump units.",
        "suggested_priority": "Medium",
        "is_primary_observation": False,
        "is_safety_concern": False,
    },
    {
        "id": 6,
        "name": "No Hooks or Holders Inside Cubicles",
        "description": "Missing or broken coat, backpack, and personal-item hooks or holders inside washroom cubicles.",
        "suggested_priority": "High",
        "is_primary_observation": True,
        "is_safety_concern": False,
    },
    {
        "id": 7,
        "name": "Faulty Flushes",
        "description": "Non-working, weak, stuck, or continuously running flush valves and cisterns.",
        "suggested_priority": "High",
        "is_primary_observation": False,
        "is_safety_concern": False,
    },
    {
        "id": 8,
        "name": "Slippery Floors",
        "description": "Standing water, soap residue, or wet tiles creating an immediate slip hazard.",
        "suggested_priority": "High",
        "is_primary_observation": False,
        "is_safety_concern": True,
    },
    {
        "id": 9,
        "name": "Missing Dustbins or Tissues",
        "description": "Absent or overflowing waste bins, missing tissue dispensers, or depleted paper supplies.",
        "suggested_priority": "Medium",
        "is_primary_observation": False,
        "is_safety_concern": False,
    },
    {
        "id": 10,
        "name": "Unpleasant Odour",
        "description": "Persistent foul smell, drainage odour, or poor exhaust ventilation affecting hygiene.",
        "suggested_priority": "High",
        "is_primary_observation": False,
        "is_safety_concern": False,
    },
]

ALLOWED_CATEGORIES = [item["name"] for item in TEN_OBSERVATIONS]
ALLOWED_PRIORITIES = ["Low", "Medium", "High", "Critical"]
ALLOWED_STATUSES = ["Submitted", "Under Review", "In Progress", "Resolved", "Rejected"]
ALLOWED_OPERATIONAL_STATUSES = [
    "Operational",
    "Partially Operational",
    "Maintenance Scheduled",
    "Temporarily Closed",
    "Inactive",
]


def utc_now_iso() -> str:
    """Return a consistent ISO-8601 UTC timestamp string."""
    return datetime.now(timezone.utc).isoformat()


def get_db_connection(db_path: str) -> sqlite3.Connection:
    """Open a SQLite connection with dictionary-like rows, WAL mode, and foreign keys enabled."""
    path_obj = Path(db_path)
    path_obj.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path_obj), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA busy_timeout = 5000;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def init_db(db_path: str) -> None:
    """Create all Washroom Connect tables and indexes if they do not exist."""
    conn = get_db_connection(db_path)
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK (role IN ('student', 'admin')),
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS washrooms (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                washroom_code TEXT NOT NULL UNIQUE,
                washroom_name TEXT NOT NULL,
                building TEXT NOT NULL,
                floor TEXT NOT NULL,
                block TEXT NOT NULL,
                gender_category TEXT NOT NULL,
                accessibility TEXT NOT NULL,
                facilities TEXT NOT NULL,
                operational_status TEXT NOT NULL DEFAULT 'Operational',
                maintenance_notes TEXT NOT NULL DEFAULT '',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS complaints (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                complaint_id TEXT NOT NULL UNIQUE,
                user_id INTEGER,
                reporter_name TEXT NOT NULL,
                washroom_id INTEGER NOT NULL,
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                priority TEXT NOT NULL CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
                status TEXT NOT NULL CHECK (status IN ('Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected')),
                admin_remarks TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
                FOREIGN KEY (washroom_id) REFERENCES washrooms(id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS complaint_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                complaint_id TEXT NOT NULL,
                previous_status TEXT,
                new_status TEXT NOT NULL,
                remarks TEXT NOT NULL DEFAULT '',
                updated_by TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_washrooms_building_floor ON washrooms(building, floor);
            CREATE INDEX IF NOT EXISTS idx_complaints_washroom ON complaints(washroom_id);
            CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
            CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints(category);
            CREATE INDEX IF NOT EXISTS idx_history_complaint_id ON complaint_history(complaint_id);
            """
        )
        conn.commit()
    finally:
        conn.close()


def serialize_washroom(row: sqlite3.Row) -> dict[str, Any]:
    """Convert a SQLite washroom row into a JSON-serializable dictionary."""
    data = dict(row)
    try:
        data["facilities"] = json.loads(data.get("facilities") or "[]")
    except (ValueError, TypeError):
        data["facilities"] = []
    return data


def generate_unique_complaint_id(conn: sqlite3.Connection) -> str:
    """Generate a collision-free complaint ID like WC-2026-4821."""
    year = datetime.now(timezone.utc).year
    for _ in range(15):
        code = f"WC-{year}-{secrets.randbelow(9000) + 1000}"
        existing = conn.execute(
            "SELECT 1 FROM complaints WHERE complaint_id = ?", (code,)
        ).fetchone()
        if existing is None:
            return code
    return f"WC-{year}-{secrets.randbelow(900000) + 100000}"


def compute_dashboard_stats(conn: sqlite3.Connection) -> dict[str, Any]:
    """Aggregate live student and administrator metrics directly from SQLite."""
    wr_totals = conn.execute(
        """
        SELECT
            COUNT(*) AS total_washrooms,
            COALESCE(SUM(CASE WHEN operational_status = 'Operational' THEN 1 ELSE 0 END), 0) AS operational_washrooms,
            COUNT(DISTINCT building) AS total_buildings
        FROM washrooms
        WHERE is_active = 1
        """
    ).fetchone()

    c_totals = conn.execute(
        """
        SELECT
            COUNT(*) AS total_complaints,
            COALESCE(SUM(CASE WHEN status IN ('Submitted', 'Under Review', 'In Progress') THEN 1 ELSE 0 END), 0) AS pending_complaints,
            COALESCE(SUM(CASE WHEN status = 'Submitted' THEN 1 ELSE 0 END), 0) AS submitted_complaints,
            COALESCE(SUM(CASE WHEN status = 'Under Review' THEN 1 ELSE 0 END), 0) AS under_review_complaints,
            COALESCE(SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END), 0) AS in_progress_complaints,
            COALESCE(SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END), 0) AS resolved_complaints,
            COALESCE(SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END), 0) AS rejected_complaints,
            COALESCE(SUM(CASE WHEN (priority = 'Critical' OR category IN ('Slippery Floors', 'Malfunctioning Door Locks'))
                AND status NOT IN ('Resolved', 'Rejected') THEN 1 ELSE 0 END), 0) AS critical_safety_complaints,
            COALESCE(SUM(CASE WHEN category = 'No Hooks or Holders Inside Cubicles' THEN 1 ELSE 0 END), 0) AS primary_observation_complaints
        FROM complaints
        """
    ).fetchone()

    building_rows = conn.execute(
        """
        SELECT
            w.building,
            COUNT(DISTINCT w.id) AS washroom_count,
            GROUP_CONCAT(DISTINCT w.floor) AS floors_csv,
            (
                SELECT COUNT(*)
                FROM complaints c
                INNER JOIN washrooms w2 ON c.washroom_id = w2.id
                WHERE w2.building = w.building
                  AND c.status IN ('Submitted', 'Under Review', 'In Progress')
            ) AS open_complaints
        FROM washrooms w
        WHERE w.is_active = 1
        GROUP BY w.building
        ORDER BY w.building ASC
        """
    ).fetchall()

    recent_rows = conn.execute(
        """
        SELECT
            c.id, c.complaint_id, c.washroom_id, c.category, c.description,
            c.priority, c.status, c.admin_remarks, c.created_at, c.updated_at,
            w.washroom_code, w.washroom_name, w.building, w.floor, w.block
        FROM complaints c
        INNER JOIN washrooms w ON c.washroom_id = w.id
        ORDER BY c.created_at DESC
        LIMIT 6
        """
    ).fetchall()

    building_summary = []
    for row in building_rows:
        floors = sorted(row["floors_csv"].split(",")) if row["floors_csv"] else []
        building_summary.append(
            {
                "building": row["building"],
                "washroom_count": row["washroom_count"],
                "floors": floors,
                "open_complaints": row["open_complaints"],
            }
        )

    return {
        "total_washrooms": wr_totals["total_washrooms"],
        "operational_washrooms": wr_totals["operational_washrooms"],
        "total_buildings": wr_totals["total_buildings"],
        "total_complaints": c_totals["total_complaints"],
        "pending_complaints": c_totals["pending_complaints"],
        "submitted_complaints": c_totals["submitted_complaints"],
        "under_review_complaints": c_totals["under_review_complaints"],
        "in_progress_complaints": c_totals["in_progress_complaints"],
        "resolved_complaints": c_totals["resolved_complaints"],
        "rejected_complaints": c_totals["rejected_complaints"],
        "critical_safety_complaints": c_totals["critical_safety_complaints"],
        "primary_observation_complaints": c_totals["primary_observation_complaints"],
        "building_summary": building_summary,
        "recent_complaints": [dict(r) for r in recent_rows],
    }
