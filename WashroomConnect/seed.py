"""
Washroom Connect - Sample Campus Data Seeding Script
----------------------------------------------------
Populates SQLite with clearly labelled fictional demonstration campus data:
- 4 sample campus buildings
- 11 sample washroom records with varied facilities & accessibility
- 12 sample complaints covering ALL ten problem observations (including two
  prominent Observation 6 entries) with complete status history records
- Optional administrator account created securely from environment variables
  ADMIN_EMAIL and ADMIN_PASSWORD or interactive terminal prompt (never hardcoded).

Usage:
    python seed.py
"""

from __future__ import annotations

import getpass
import json
import os
import sys
from datetime import datetime, timedelta, timezone

from config import BaseConfig
from database import get_db_connection, init_db


def _hours_ago(hours: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()


def seed_database(
    db_path: str = BaseConfig.DATABASE_PATH,
    admin_email: str | None = None,
    admin_password: str | None = None,
    interactive: bool = False,
) -> dict[str, int]:
    """Initialize and seed clearly labelled sample campus demonstration records."""
    init_db(db_path)
    conn = get_db_connection(db_path)
    inserted_washrooms = 0
    inserted_complaints = 0
    created_admin = 0

    try:
        # 1. Seed clearly labelled fictional campus washrooms if empty
        existing_wr = conn.execute("SELECT COUNT(*) AS cnt FROM washrooms").fetchone()["cnt"]
        code_to_id: dict[str, int] = {}

        if existing_wr == 0:
            created_at = _hours_ago(120)
            sample_washrooms = [
                (
                    "WR-A-G01",
                    "Block A Ground East Washroom",
                    "Academic Block A (Demo)",
                    "Ground Floor",
                    "East Wing",
                    "Men",
                    "Wheelchair Accessible",
                    ["Jet Sprays", "Mirrors", "Soap Dispensers", "Cubicle Hooks", "Dustbins", "Exhaust Ventilation"],
                    "Operational",
                    "Routine housekeeping completed every 4 hours.",
                ),
                (
                    "WR-A-G02",
                    "Block A Ground West Washroom",
                    "Academic Block A (Demo)",
                    "Ground Floor",
                    "West Wing",
                    "Women",
                    "Wheelchair Accessible",
                    ["Jet Sprays", "Mirrors", "Soap Dispensers", "Dustbins", "Tissue Dispenser"],
                    "Operational",
                    "Cubicle hook retrofit scheduled for all 4 stalls.",
                ),
                (
                    "WR-A-101",
                    "Block A First Floor North Washroom",
                    "Academic Block A (Demo)",
                    "1st Floor",
                    "North Corridor",
                    "Men",
                    "Standard Access",
                    ["Mirrors", "Soap Dispensers", "Dustbins"],
                    "Partially Operational",
                    "Tap fixture replacement queued for Basin #2.",
                ),
                (
                    "WR-A-201",
                    "Block A Second Floor Accessible Washroom",
                    "Academic Block A (Demo)",
                    "2nd Floor",
                    "South Wing",
                    "All-Gender / Accessible",
                    "Wheelchair Accessible + Grab Bars",
                    ["Jet Sprays", "Mirrors", "Soap Dispensers", "Cubicle Hooks", "Dustbins", "Tissue Dispenser", "Wheelchair Grab Bars"],
                    "Operational",
                    "Verified fully functional during weekly inspection.",
                ),
                (
                    "WR-B-G01",
                    "Engineering Wing Ground Workshop Washroom",
                    "Engineering Wing B (Demo)",
                    "Ground Floor",
                    "Workshop Corridor",
                    "Men",
                    "Standard Access",
                    ["Mirrors", "Dustbins"],
                    "Maintenance Scheduled",
                    "Plumbing team assigned for flush valve servicing.",
                ),
                (
                    "WR-B-101",
                    "Engineering Wing First Floor CS Washroom",
                    "Engineering Wing B (Demo)",
                    "1st Floor",
                    "CS Lab Wing",
                    "Women",
                    "Wheelchair Accessible",
                    ["Jet Sprays", "Mirrors", "Soap Dispensers", "Dustbins", "Tissue Dispenser"],
                    "Operational",
                    "Priority check requested for Stall #2 door latch and cubicle hooks.",
                ),
                (
                    "WR-B-201",
                    "Engineering Wing Second Floor Seminar Washroom",
                    "Engineering Wing B (Demo)",
                    "2nd Floor",
                    "Seminar Wing",
                    "Men",
                    "Standard Access",
                    ["Jet Sprays", "Soap Dispensers", "Dustbins"],
                    "Operational",
                    "Wall mirror mounting brackets awaiting delivery.",
                ),
                (
                    "WR-L-G01",
                    "Central Library Ground Atrium Washroom",
                    "Central Library Complex (Demo)",
                    "Ground Floor",
                    "Main Atrium",
                    "Women",
                    "Wheelchair Accessible",
                    ["Jet Sprays", "Mirrors", "Soap Dispensers", "Cubicle Hooks", "Dustbins", "Tissue Dispenser", "Exhaust Ventilation"],
                    "Operational",
                    "Soap dispensers refilled and checked.",
                ),
                (
                    "WR-L-101",
                    "Central Library First Floor Reading Washroom",
                    "Central Library Complex (Demo)",
                    "1st Floor",
                    "Quiet Reading Wing",
                    "All-Gender / Accessible",
                    "Wheelchair Accessible + Grab Bars",
                    ["Jet Sprays", "Mirrors", "Soap Dispensers", "Cubicle Hooks", "Dustbins", "Tissue Dispenser", "Wheelchair Grab Bars"],
                    "Operational",
                    "All accessories verified intact.",
                ),
                (
                    "WR-S-G01",
                    "Science Pavilion Ground Chemistry Washroom",
                    "Science & Labs Pavilion (Demo)",
                    "Ground Floor",
                    "East Lab Block",
                    "Men",
                    "Standard Access",
                    ["Mirrors", "Soap Dispensers", "Dustbins"],
                    "Partially Operational",
                    "Wet-floor signage placed near sink drainage line.",
                ),
                (
                    "WR-S-101",
                    "Science Pavilion First Floor Physics Washroom",
                    "Science & Labs Pavilion (Demo)",
                    "1st Floor",
                    "West Lab Block",
                    "Women",
                    "Wheelchair Accessible",
                    ["Jet Sprays", "Mirrors", "Soap Dispensers", "Dustbins", "Exhaust Ventilation"],
                    "Operational",
                    "Dustbins and tissue rolls restocked.",
                ),
            ]

            for item in sample_washrooms:
                cur = conn.execute(
                    """
                    INSERT INTO washrooms (
                        washroom_code, washroom_name, building, floor, block,
                        gender_category, accessibility, facilities, operational_status,
                        maintenance_notes, is_active, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
                    """,
                    (
                        item[0],
                        item[1],
                        item[2],
                        item[3],
                        item[4],
                        item[5],
                        item[6],
                        json.dumps(item[7]),
                        item[8],
                        item[9],
                        created_at,
                        created_at,
                    ),
                )
                code_to_id[item[0]] = int(cur.lastrowid)
                inserted_washrooms += 1
        else:
            for row in conn.execute("SELECT id, washroom_code FROM washrooms").fetchall():
                code_to_id[row["washroom_code"]] = row["id"]

        # 2. Seed sample complaints covering all ten observations if empty
        existing_c = conn.execute("SELECT COUNT(*) AS cnt FROM complaints").fetchone()["cnt"]
        if existing_c == 0:
            sample_complaints = [
                {
                    "complaint_id": "WC-2026-1001",
                    "reporter": "Aarav M. (Sample)",
                    "code": "WR-A-G02",
                    "category": "No Hooks or Holders Inside Cubicles",
                    "description": "None of the four cubicles have coat or backpack hooks on the inside of the doors. Students carrying laptops and lab coats have nowhere clean to hang bags.",
                    "priority": "High",
                    "status": "In Progress",
                    "admin_remarks": "Stainless steel heavy-duty hooks procured; carpenter scheduled to install across all 4 cubicles.",
                    "created_hrs": 38,
                    "history": [
                        (None, "Submitted", "Complaint registered by student via Washroom Connect.", "Student Portal", 38),
                        ("Submitted", "Under Review", "Verified missing hooks during Block A morning inspection.", "Campus Facility Admin", 30),
                        ("Under Review", "In Progress", "Stainless steel heavy-duty hooks procured; carpenter scheduled to install across all 4 cubicles.", "Campus Facility Admin", 12),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1002",
                    "reporter": "Meera S. (Sample)",
                    "code": "WR-B-101",
                    "category": "Malfunctioning Door Locks",
                    "description": "The sliding latch on Cubicle #2 does not align with the frame and pops open easily. Immediate privacy and safety concern during lab breaks.",
                    "priority": "Critical",
                    "status": "Under Review",
                    "admin_remarks": "Flagged as safety priority. Maintenance supervisor notified for same-day lock replacement.",
                    "created_hrs": 20,
                    "history": [
                        (None, "Submitted", "Safety & privacy issue reported via Washroom Connect.", "Student Portal", 20),
                        ("Submitted", "Under Review", "Flagged as safety priority. Maintenance supervisor notified for same-day lock replacement.", "Campus Facility Admin", 15),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1003",
                    "reporter": "Rohan K. (Sample)",
                    "code": "WR-S-G01",
                    "category": "Slippery Floors",
                    "description": "Water is pooling near the first two sinks because of a slow drain, making the floor tiles extremely slippery near the entrance.",
                    "priority": "High",
                    "status": "Submitted",
                    "admin_remarks": "",
                    "created_hrs": 6,
                    "history": [
                        (None, "Submitted", "High-priority slip hazard submitted by student.", "Student Portal", 6),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1004",
                    "reporter": "Devika N. (Sample)",
                    "code": "WR-B-G01",
                    "category": "Faulty Flushes",
                    "description": "Flush lever in Cubicle #1 is loose and fails to clear water properly; Cubicle #3 flush valve runs continuously.",
                    "priority": "High",
                    "status": "In Progress",
                    "admin_remarks": "Plumbing technician replacing both cistern valves and flush seals.",
                    "created_hrs": 44,
                    "history": [
                        (None, "Submitted", "Complaint submitted via Washroom Connect.", "Student Portal", 44),
                        ("Submitted", "Under Review", "Confirmed water leakage and valve wear.", "Campus Facility Admin", 36),
                        ("Under Review", "In Progress", "Plumbing technician replacing both cistern valves and flush seals.", "Campus Facility Admin", 18),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1005",
                    "reporter": "Karthik P. (Sample)",
                    "code": "WR-A-101",
                    "category": "Old Washroom Fixtures",
                    "description": "Two washbasin taps are corroded and wobble at the base, causing water to spray unevenly when turned on.",
                    "priority": "Medium",
                    "status": "Under Review",
                    "admin_remarks": "Replacement chrome pillar taps added to this week hardware requisition.",
                    "created_hrs": 52,
                    "history": [
                        (None, "Submitted", "Complaint submitted via Washroom Connect.", "Student Portal", 52),
                        ("Submitted", "Under Review", "Replacement chrome pillar taps added to this week hardware requisition.", "Campus Facility Admin", 28),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1006",
                    "reporter": "Nikhil R. (Sample)",
                    "code": "WR-S-G01",
                    "category": "No Jet Sprays",
                    "description": "Cubicles #1 and #2 are missing jet spray hoses and holders completely.",
                    "priority": "Medium",
                    "status": "Submitted",
                    "admin_remarks": "",
                    "created_hrs": 14,
                    "history": [
                        (None, "Submitted", "Complaint submitted via Washroom Connect.", "Student Portal", 14),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1007",
                    "reporter": "Pranav V. (Sample)",
                    "code": "WR-B-201",
                    "category": "No Mirrors",
                    "description": "There is no mirror mounted above the washbasin counter in the second floor seminar wing washroom.",
                    "priority": "Low",
                    "status": "Submitted",
                    "admin_remarks": "",
                    "created_hrs": 31,
                    "history": [
                        (None, "Submitted", "Complaint submitted via Washroom Connect.", "Student Portal", 31),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1008",
                    "reporter": "Ananya D. (Sample)",
                    "code": "WR-L-G01",
                    "category": "Empty or Non-Functional Soap Dispensers",
                    "description": "Both wall-mounted liquid soap dispensers beside the atrium washbasins were empty after lunch hours.",
                    "priority": "Medium",
                    "status": "Resolved",
                    "admin_remarks": "Dispensers refilled with antibacterial handwash and pump nozzles cleaned.",
                    "created_hrs": 72,
                    "history": [
                        (None, "Submitted", "Complaint submitted via Washroom Connect.", "Student Portal", 72),
                        ("Submitted", "In Progress", "Housekeeping team assigned to refill dispensers.", "Campus Facility Admin", 68),
                        ("In Progress", "Resolved", "Dispensers refilled with antibacterial handwash and pump nozzles cleaned.", "Campus Facility Admin", 65),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1009",
                    "reporter": "Sneha T. (Sample)",
                    "code": "WR-S-101",
                    "category": "Missing Dustbins or Tissues",
                    "description": "Tissue roll dispenser was empty and the corner pedal dustbin was missing after morning cleaning.",
                    "priority": "Medium",
                    "status": "Resolved",
                    "admin_remarks": "Placed new covered pedal dustbin and restocked tissue rolls.",
                    "created_hrs": 60,
                    "history": [
                        (None, "Submitted", "Complaint submitted via Washroom Connect.", "Student Portal", 60),
                        ("Submitted", "Resolved", "Placed new covered pedal dustbin and restocked tissue rolls.", "Campus Facility Admin", 54),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1010",
                    "reporter": "Siddharth B. (Sample)",
                    "code": "WR-A-101",
                    "category": "Unpleasant Odour",
                    "description": "Strong drainage odour near the far wall; exhaust fan switch appears disconnected.",
                    "priority": "High",
                    "status": "Under Review",
                    "admin_remarks": "Electrician and sanitation team scheduled to inspect exhaust fan and floor trap.",
                    "created_hrs": 25,
                    "history": [
                        (None, "Submitted", "Complaint submitted via Washroom Connect.", "Student Portal", 25),
                        ("Submitted", "Under Review", "Electrician and sanitation team scheduled to inspect exhaust fan and floor trap.", "Campus Facility Admin", 19),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1011",
                    "reporter": "Ishita G. (Sample)",
                    "code": "WR-B-101",
                    "category": "No Hooks or Holders Inside Cubicles",
                    "description": "Cubicle #1 and #3 have broken plastic hook stubs with no wall shelf or bag holder for student backpacks.",
                    "priority": "High",
                    "status": "Submitted",
                    "admin_remarks": "",
                    "created_hrs": 9,
                    "history": [
                        (None, "Submitted", "Primary observation complaint registered via Washroom Connect.", "Student Portal", 9),
                    ],
                },
                {
                    "complaint_id": "WC-2026-1012",
                    "reporter": "Varun L. (Sample)",
                    "code": "WR-A-G01",
                    "category": "No Mirrors",
                    "description": "Reported mirror missing in Ground East washroom.",
                    "priority": "Low",
                    "status": "Rejected",
                    "admin_remarks": "Site inspection confirmed all three mirrors in WR-A-G01 are intact; likely intended for Engineering Wing B.",
                    "created_hrs": 84,
                    "history": [
                        (None, "Submitted", "Complaint submitted via Washroom Connect.", "Student Portal", 84),
                        ("Submitted", "Rejected", "Site inspection confirmed all three mirrors in WR-A-G01 are intact; likely intended for Engineering Wing B.", "Campus Facility Admin", 78),
                    ],
                },
            ]

            for item in sample_complaints:
                wr_id = code_to_id.get(item["code"])
                if not wr_id:
                    continue
                created_at = _hours_ago(item["created_hrs"])
                updated_at = _hours_ago(item["history"][-1][4])

                conn.execute(
                    """
                    INSERT INTO complaints (
                        complaint_id, user_id, reporter_name, washroom_id, category,
                        description, priority, status, admin_remarks, created_at, updated_at
                    ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item["complaint_id"],
                        item["reporter"],
                        wr_id,
                        item["category"],
                        item["description"],
                        item["priority"],
                        item["status"],
                        item["admin_remarks"],
                        created_at,
                        updated_at,
                    ),
                )

                for prev_s, next_s, remarks, by_who, hrs in item["history"]:
                    conn.execute(
                        """
                        INSERT INTO complaint_history (
                            complaint_id, previous_status, new_status, remarks, updated_by, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?)
                        """,
                        (item["complaint_id"], prev_s, next_s, remarks, by_who, _hours_ago(hrs)),
                    )
                inserted_complaints += 1

        # 3. Secure administrator account initialization (via ADMIN_EMAIL / ADMIN_PASSWORD or prompt)
        existing_admin = conn.execute(
            "SELECT id, email FROM users WHERE role = 'admin' LIMIT 1"
        ).fetchone()

        if existing_admin is None:
            resolved_email = (
                admin_email
                or os.environ.get("ADMIN_EMAIL")
                or BaseConfig.ADMIN_EMAIL
            ).strip().lower()
            resolved_password = (
                admin_password
                if admin_password is not None
                else os.environ.get("ADMIN_PASSWORD", "")
            ).strip()

            if not resolved_password and interactive and sys.stdin.isatty():
                print("\nNo administrator password found in ADMIN_PASSWORD.")
                print(
                    f"Create a local demonstration admin password for {resolved_email} "
                    "(or press Enter to complete one-time setup later in /login):"
                )
                candidate = getpass.getpass("Admin Password (min 8 chars): ").strip()
                if candidate and len(candidate) < 8:
                    raise ValueError("ADMIN_PASSWORD must be at least 8 characters long.")
                resolved_password = candidate

            if resolved_password:
                if len(resolved_password) < 8:
                    raise ValueError("ADMIN_PASSWORD must be at least 8 characters long.")

                from werkzeug.security import generate_password_hash

                password_hash = generate_password_hash(resolved_password)
                conn.execute(
                    """
                    INSERT INTO users (name, email, password_hash, role, created_at)
                    VALUES (?, ?, ?, 'admin', ?)
                    """,
                    ("Campus Facility Admin", resolved_email, password_hash, _hours_ago(0)),
                )
                created_admin = 1

        conn.commit()
    finally:
        conn.close()

    return {
        "washrooms": inserted_washrooms,
        "complaints": inserted_complaints,
        "admin_created": created_admin,
    }


if __name__ == "__main__":
    try:
        summary = seed_database(interactive=True)
    except ValueError as err:
        print(f"Error: {err}", file=sys.stderr)
        sys.exit(1)

    print("Washroom Connect SQLite database initialized successfully.")
    print(
        f"Seeded {summary['washrooms']} sample washrooms, "
        f"{summary['complaints']} sample complaints, "
        f"and {summary['admin_created']} administrator account(s)."
    )
    if summary["admin_created"] == 0:
        print(
            "Tip: Set ADMIN_EMAIL and ADMIN_PASSWORD before running seed.py, "
            "or open http://127.0.0.1:5000/login to complete one-time admin setup."
        )
