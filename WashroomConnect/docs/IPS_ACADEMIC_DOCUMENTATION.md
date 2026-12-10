# Washroom Connect — IPS Academic Documentation
## Smart Campus Washroom Locator & Facility Management System

---

## A. Problem Identification

During daily campus life, students move rapidly between lecture halls, laboratories, and libraries. Two recurring operational gaps affect hygiene, accessibility, and student comfort:

1. **Discoverability Gap:** New students, visitors, and students needing wheelchair-accessible washrooms have no structured directory showing which building floors contain functional washrooms and what facilities are available inside them.
2. **Maintenance Feedback Gap:** Broken fixtures, missing cubicle hooks, empty soap dispensers, broken locks, and slippery floors often go unreported because there is no centralized reporting channel or transparent way to verify whether a complaint was resolved.

---

## B. Problem Statement

Design and develop **Washroom Connect**, a web-based campus washroom locator and facility maintenance management system using **Python Flask** and **SQLite**, enabling students to locate washrooms by building and floor, inspect available facilities, submit categorized maintenance complaints with unique tracking IDs, and track resolution progress, while allowing authenticated administrators to prioritize, update, and resolve complaints and maintain washroom records.

---

## C. Project Objectives

1. Provide a clean, step-by-step campus washroom locator (`Building -> Floor -> Washroom`).
2. Display accurate facility checklists, accessibility notes, operational status, and unresolved complaints for every registered washroom.
3. Translate **ten campus research observations** into **ten predefined maintenance issue categories (Issue Category 01–10)** that students independently select when reporting a problem, with **Observation 6 (No Hooks or Holders Inside Cubicles)** highlighted as the **Primary Research Finding**.
4. Provide category-based **Recommended Priority** defaults (which administrators can review and adjust), and automatically elevate safety-related issues (**Malfunctioning Door Locks** and **Slippery Floors**) for faster administrative response.
5. Generate unique complaint IDs (e.g., `WC-2026-1001`) and store all records persistently in SQLite with full status history timelines.
6. Implement secure, role-based administrator authentication and CRUD management for campus washrooms.

---

## D. From Campus Research Observations to Predefined Issue Categories

During our IPS field research, we identified ten recurring facility and maintenance challenges. In the Washroom Connect application, these research findings serve as ten predefined maintenance issue categories that students independently choose from when submitting a report:

| Category | Issue Category Name | Campus Research Impact | Recommended Priority |
| :- | :--- | :--- | :--- |
| Issue Category 01 | Old Washroom Fixtures | Worn taps and basins waste water and discourage handwashing. | Medium |
| Issue Category 02 | No Jet Sprays | Essential hygiene accessory expected in campus washrooms. | Medium |
| Issue Category 03 | No Mirrors | Affects daily personal grooming and usability. | Low |
| Issue Category 04 | Malfunctioning Door Locks | Direct privacy and student safety risk inside cubicles. | **Critical (Safety Auto-Flag)** |
| Issue Category 05 | Empty or Non-Functional Soap Dispensers | Prevents proper hand hygiene and increases illness spread. | Medium |
| Issue Category 06 | **No Hooks or Holders Inside Cubicles** | **Primary Research Finding (Observation 6)** — Students carry backpacks, laptops, and lab coats with nowhere hygienic to place them. | **High (Primary Research Finding)** |
| Issue Category 07 | Faulty Flushes | Causes unsanitary conditions, water waste, and rapid facility degradation. | High |
| Issue Category 08 | Slippery Floors | Immediate risk of physical falls and injury. | **High (Safety Auto-Flag)** |
| Issue Category 09 | Missing Dustbins or Tissues | Leads to littering, blocked drains, and hygiene gaps. | Medium |
| Issue Category 10 | Unpleasant Odour | Signals ventilation or drainage failure, making facilities unusable. | High |

---

## E. Why Observation 6 Was Selected as the Primary Research Finding

**Observation 6 ("No Hooks or Holders Inside Cubicles" — Issue Category 06)** was selected as the **Primary Research Finding** of this IPS project because:
- Almost every engineering student carries a heavy backpack containing a laptop, notebooks, charger, or lab coat between classes.
- Without a working hook or holder inside a cubicle, students are forced to either place bags on damp washroom floors (unhygienic and risky for electronics) or leave bags unattended outside.
- Installing heavy-duty stainless-steel cubicle hooks is a low-cost, high-impact fix once campus maintenance teams know *exactly which building, floor, and washroom* is missing them.
- In the application interface, Issue Category 06 is visually highlighted as our Primary Research Finding without forcing students to select it—students always choose the exact issue category they encountered.

---

## F. Problem Decomposition

The system is decomposed into four clear layers:
1. **Presentation Layer (HTML5, CSS3, Vanilla JS / React Preview):** Landing page, Student Dashboard, Washroom Locator, Washroom Details, Issue Reporting Form, Complaint Tracking Timeline, Admin Login, and Admin Console.
2. **Application & Routing Layer (Flask Blueprints):**
   - `routes/auth.py` — Session login/logout, Werkzeug hashing, RBAC (`@admin_required`).
   - `routes/washrooms.py` — Dashboard KPIs, Building/Floor filters, Washroom Details.
   - `routes/complaints.py` — Category list, complaint validation, safety auto-flagging, unique ID generation, tracking timeline.
   - `routes/admin.py` — Complaint triage, status/priority/remark updates, audit history, washroom CRUD.
3. **Database Layer (`database.py` + SQLite):** Four relational tables with foreign keys and indexes.
4. **Verification Layer (`tests/` + `pytest`):** Isolated temporary SQLite database validating all critical workflows.

---

## G. Input and Output Analysis

| Workflow | Primary Inputs | Validation Rules | Outputs |
| :--- | :--- | :--- | :--- |
| Locate Washroom | `building`, `floor`, `gender` | Parameterized SQL filters | Matching washroom list + facility summaries |
| Submit Complaint | `reporter_name`, `washroom_id`, `category`, `description`, `priority` | Required fields, category in 10 predefined issue categories, description 10–1000 chars, active washroom | Unique `complaint_id`, SQLite record, initial history entry |
| Track Complaint | `complaint_id` | Format `WC-YYYY-NNNN` | Complaint details, current status, chronological history |
| Admin Update | `status`, `priority`, `admin_remarks` | Authenticated admin session + valid enum values + CSRF token | Updated complaint row + appended `complaint_history` entry |

---

## H. Algorithm Design & I. Pseudocode

### Algorithm 1: Locating a Washroom (Building -> Floor -> Washroom)
```text
ALGORITHM LocateWashroom(building, floor, gender)
1. START
2. Initialize empty list of SQL conditions and parameter list.
3. Add condition "is_active = 1".
4. IF building is not empty THEN
       Add "building = ?" and append building to parameters
5. IF floor is not empty THEN
       Add "floor = ?" and append floor to parameters
6. IF gender is not empty THEN
       Add "gender_category = ?" and append gender to parameters
7. Execute parameterized SELECT query joining open complaint counts.
8. Convert each row's JSON facilities string into a list.
9. RETURN list of matching washrooms, available buildings, and available floors.
10. END
```

### Algorithm 2: Selecting a Building and Floor Dynamically
```text
ALGORITHM FilterFloorsByBuilding(selectedBuilding)
1. START
2. IF selectedBuilding is selected THEN
       Query DISTINCT floor FROM washrooms WHERE is_active = 1 AND building = selectedBuilding
3. ELSE
       Query DISTINCT floor FROM washrooms WHERE is_active = 1
4. Reset previously selected floor if it does not exist in the returned floor list.
5. Refresh displayed washroom cards.
6. END
```

### Algorithm 3: Submitting a Maintenance Complaint
```text
ALGORITHM SubmitComplaint(reporterName, washroomId, category, description, priority)
1. START
2. Validate reporterName length (2..80), description length (10..1000), valid washroomId.
3. Verify category belongs to ALLOWED_CATEGORIES (the 10 predefined issue categories).
4. IF validation fails THEN RETURN HTTP 400 with clear error message.
5. Verify washroomId exists and is active in SQLite; otherwise RETURN HTTP 404.
6. IF category IN ("Slippery Floors", "Malfunctioning Door Locks") AND priority IN ("Low", "Medium") THEN
       Set priority = "High"
7. Generate unique complaint_id (WC-YYYY-NNNN) checking database for collisions.
8. INSERT record into complaints table with status = "Submitted".
9. INSERT initial audit record into complaint_history table.
10. COMMIT transaction and RETURN HTTP 201 with complaint_id.
11. END
```

### Algorithm 4: Tracking a Complaint
```text
ALGORITHM TrackComplaint(complaintId)
1. START
2. Trim whitespace and convert complaintId to uppercase.
3. Validate format matches WC-YYYY-NNNN.
4. Query complaints JOIN washrooms WHERE UPPER(complaint_id) = complaintId.
5. IF not found THEN RETURN HTTP 404.
6. Query complaint_history WHERE complaint_id = complaintId ORDER BY created_at ASC.
7. Mask private student details and RETURN complaint object + timeline history.
8. END
```

### Algorithm 5: Updating Complaint Status (Administrator)
```text
ALGORITHM AdminUpdateComplaint(complaintId, newStatus, newPriority, adminRemarks)
1. START
2. Verify active admin session (@admin_required) and valid CSRF token.
3. Fetch existing complaint row; IF missing RETURN HTTP 404.
4. Validate newStatus in ALLOWED_STATUSES and newPriority in ALLOWED_PRIORITIES.
5. UPDATE complaints SET status, priority, admin_remarks, updated_at.
6. IF status, priority, or remarks changed THEN
       INSERT row into complaint_history recording previous_status -> new_status, remarks, admin name, timestamp.
7. COMMIT transaction and RETURN updated complaint + full history.
8. END
```

---

## J. Flowcharts

### Workflow 1: Student Issue Reporting & Tracking
```text
[Start]
   |
   v
[Select Building -> Floor -> Washroom]
   |
   v
[Select 1 of 10 Predefined Issue Categories (Category 06: Primary Research Finding)]
   |
   v
<Is Category Slippery Floors or Door Locks?> --Yes--> [Apply Recommended High/Critical Safety Priority]
   | No                                                      |
   +---------------------------+-----------------------------+
                               v
                [Enter Display Name & Description]
                               |
                               v
                   <Server Validation Passes?> --No--> [Show Error Message]
                               | Yes
                               v
           [Generate Unique Complaint ID (WC-YYYY-NNNN)]
                               |
                               v
       [Save to SQLite complaints + complaint_history Tables]
                               |
                               v
             [Display ID -> Student Tracks Timeline]
                               |
                               v
                            [End]
```

### Workflow 2: Administrator Triage & Resolution
```text
[Admin Opens /login] -> [Verify Werkzeug Hash] --Invalid--> [401 Error]
                               | Valid
                               v
                 [Create Authenticated Session]
                               |
                               v
          [Filter Complaints by Building / Status / Priority]
                               |
                               v
        [Update Status (e.g., In Progress) + Add Remarks]
                               |
                               v
    [Update complaints Table & Append complaint_history Entry]
                               |
                               v
        [Student Immediately Sees Updated Timeline]
```

---

## K. Python Concepts Used

- **Variables & Data Types:** Strings (`complaint_id`, `category`), integers (`washroom_id`, `is_active`), booleans (`is_primary_observation`), lists (`facilities`), dictionaries (`TEN_OBSERVATIONS`, JSON payloads).
- **Operators:** Comparison (`==`, `!=`, `<`, `>`), logical (`and`, `or`, `not`), membership (`in`, `not in`).
- **Conditional Statements:** `if / elif / else` for validation, safety auto-flagging, and dynamic SQL filter construction.
- **Loops:** `for` loops to serialize SQLite rows, seed sample records, and build complaint history lists.
- **Functions & Decorators:** Modular route functions, `create_app()` factory, and `@admin_required` decorator using `functools.wraps`.
- **Lists & Dictionaries:** Storing canonical observations, serializing JSON responses, and mapping config classes.
- **Modules & Blueprints:** Separating concerns across `config.py`, `database.py`, `seed.py`, `app.py`, and `routes/*.py`.
- **Exception Handling (`try / except / finally`):** Safely parsing integers/JSON and guaranteeing SQLite connections close cleanly.
- **Database Operations (`sqlite3`):** Parameterized queries (`?`), foreign keys (`PRAGMA foreign_keys = ON`), transactions (`commit()`), and aggregate SQL queries.

---

## L. Database Design

Four normalized SQLite tables with foreign key relationships:
- `users (1)` <--- `(0..N) complaints` (`user_id` nullable for guest student submissions)
- `washrooms (1)` <--- `(0..N) complaints` (`washroom_id` NOT NULL, `ON DELETE RESTRICT`)
- `complaints (1)` <--- `(1..N) complaint_history` (`complaint_id` NOT NULL, `ON DELETE CASCADE`)

Indexes on `(building, floor)`, `washroom_id`, `status`, `category`, and `complaint_history(complaint_id)` keep searches fast even as complaint volume grows.

---

## M. Testing Documentation (20-Scenario Matrix)

| ID | Scenario | Automated Test File | Verification Status |
| :- | :--- | :--- | :--- |
| 1 | Homepage loads | `tests/test_washrooms.py` | Run locally via `pytest` |
| 2 | Student dashboard loads live SQLite stats | `tests/test_washrooms.py` | Run locally via `pytest` |
| 3 | Building filters work | `tests/test_washrooms.py` | Run locally via `pytest` |
| 4 | Floor filters work | `tests/test_washrooms.py` | Run locally via `pytest` |
| 5 | Washroom details display correctly | `tests/test_washrooms.py` | Run locally via `pytest` |
| 6 | All ten issue categories are available | `tests/test_complaints.py` | Run locally via `pytest` |
| 7 | Complaint submission succeeds | `tests/test_complaints.py` | Run locally via `pytest` |
| 8 | Invalid submissions are rejected | `tests/test_complaints.py` | Run locally via `pytest` |
| 9 | Complaint IDs are unique | `tests/test_complaints.py` | Run locally via `pytest` |
| 10 | Complaint data persists in SQLite | `tests/test_complaints.py` | Run locally via `pytest` |
| 11 | Complaint tracking works | `tests/test_complaints.py` | Run locally via `pytest` |
| 12 | Admin authentication succeeds | `tests/test_auth.py` | Run locally via `pytest` |
| 13 | Incorrect credentials are rejected | `tests/test_auth.py` | Run locally via `pytest` |
| 14 | Admin can view all complaints | `tests/test_complaints.py` | Run locally via `pytest` |
| 15 | Admin can update complaint status | `tests/test_complaints.py` | Run locally via `pytest` |
| 16 | Admin remarks are saved | `tests/test_complaints.py` | Run locally via `pytest` |
| 17 | Complaint history is maintained | `tests/test_complaints.py` | Run locally via `pytest` |
| 18 | Students cannot perform admin actions | `tests/test_auth.py` | Run locally via `pytest` |
| 19 | Washroom records can be created & updated | `tests/test_washrooms.py` | Run locally via `pytest` |
| 20 | Responsive mobile layout works | Manual CSS media-query check | Verified via responsive layout |

---

## N. Current Limitations

- **Implemented now:** Manual campus directory (`Building -> Floor -> Washroom`), student complaint reporting, tracking timeline, SQLite persistence, and authenticated admin triage.
- **Not implemented (by design for IPS scope):** No GPS live navigation, no IoT occupancy sensors, no automated SMS/email alerts, and no real-time live washroom vacancy detection.

---

## O. Proposed Future Scope

The following enhancements are proposed for future iterations (clearly distinct from current functionality):
1. **QR Code Washroom Posters:** Scanning a door QR code opens the exact washroom details and pre-fills the report form.
2. **Interactive Floor-Plan Campus Maps:** Visual SVG building floor layouts highlighting washroom corridors.
3. **Automated Maintenance Notifications:** Email or messaging alerts to campus facility supervisors when a Critical safety complaint is filed.
4. **Facility Analytics:** Monthly trend reports showing recurring fixture failures per building.
5. **IoT Sensor Integration:** Optional water-leakage or soap-level telemetry sensors in future smart-campus upgrades.
