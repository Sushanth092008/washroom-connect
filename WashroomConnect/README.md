# Washroom Connect
## Smart Campus Washroom Locator & Facility Management System

**Tagline:** *Find. Check. Report.*  
**Course:** B.Tech Computer Science & Engineering — Introduction to Problem Solving (IPS)  
**Stack:** Python 3, Flask, SQLite (`sqlite3`), HTML5, CSS3, Vanilla JavaScript, `pytest`

> **Demonstration Data Notice:** All buildings, washrooms, and complaints seeded by `seed.py` are clearly labelled fictional sample records created for academic demonstration. They do not represent verified data for any real institution.

---

## 1. Project Overview

Washroom Connect solves two everyday campus problems:
1. Students struggle to locate accessible, functional washrooms across multi-floor buildings.
2. Maintenance issues (such as missing cubicle hooks, faulty flushes, or slippery floors) lack a structured reporting and status-tracking workflow.

### Ten Predefined Issue Categories (From IPS Campus Research)
Based on our campus research, we identified ten facility and maintenance challenges. In Washroom Connect, students independently select from these ten predefined issue categories when reporting a problem:

1. **Issue Category 01:** Old Washroom Fixtures *(Recommended Priority: Medium)*
2. **Issue Category 02:** No Jet Sprays *(Recommended Priority: Medium)*
3. **Issue Category 03:** No Mirrors *(Recommended Priority: Low)*
4. **Issue Category 04:** Malfunctioning Door Locks *(Safety & Privacy — Recommended Priority: Critical, auto-elevated)*
5. **Issue Category 05:** Empty or Non-Functional Soap Dispensers *(Recommended Priority: Medium)*
6. **Issue Category 06: No Hooks or Holders Inside Cubicles *(Primary Research Finding — Observation 6; Recommended Priority: High)***
7. **Issue Category 07:** Faulty Flushes *(Recommended Priority: High)*
8. **Issue Category 08:** Slippery Floors *(Safety Hazard — Recommended Priority: High, auto-elevated)*
9. **Issue Category 09:** Missing Dustbins or Tissues *(Recommended Priority: Medium)*
10. **Issue Category 10:** Unpleasant Odour *(Recommended Priority: High)*

---

## 2. Exact Windows + Visual Studio Code Setup Guide

Follow these steps in a **Visual Studio Code Terminal (Command Prompt / PowerShell)** inside the `WashroomConnect` directory:

### Step 1: Verify Python 3 is Installed
```bat
python --version
```
Expected output: `Python 3.10.x` or newer.

### Step 2: Create a Virtual Environment
```bat
cd WashroomConnect
python -m venv venv
```

### Step 3: Activate the Virtual Environment (Windows)
- **Command Prompt (`cmd`):**
  ```bat
  venv\Scripts\activate
  ```
- **PowerShell:**
  ```powershell
  .\venv\Scripts\Activate.ps1
  ```

### Step 4: Install Python Dependencies
```bat
pip install -r requirements.txt
```

### Step 5: Set Administrator Environment Variables & Seed SQLite Data
Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your terminal before running `seed.py` (credentials are never hardcoded in source files or exposed in frontend code):
- **Windows Command Prompt (`cmd`):**
  ```bat
  set ADMIN_EMAIL=admin@campus-demo.edu
  set ADMIN_PASSWORD=ChooseYourOwnSecurePassword123
  python seed.py
  ```
- **Windows PowerShell:**
  ```powershell
  $env:ADMIN_EMAIL="admin@campus-demo.edu"
  $env:ADMIN_PASSWORD="ChooseYourOwnSecurePassword123"
  python seed.py
  ```
*(Password must be at least 8 characters. It is salted and hashed with Werkzeug before storing in SQLite. If you run `python seed.py` without setting `ADMIN_PASSWORD`, it will prompt you interactively or let you complete one-time admin setup at `http://127.0.0.1:5000/login`.)*

### Step 6: Start the Flask Server
```bat
python app.py
```

### Step 7: Open in Your Browser
Visit: `http://127.0.0.1:5000`

### Step 8: Run Automated Tests (`pytest`)
```bat
pytest -v
```

---

## 3. Production Security Notes

Before deploying outside local development:
- Set a strong random `FLASK_SECRET_KEY` environment variable.
- Set `FLASK_ENV=production` and `FLASK_COOKIE_SECURE=true` behind HTTPS.
- Never commit `.env` files or real administrator passwords to GitHub.

---

## 4. Database Tables (`instance/washroom.db`)

- `users`: `id`, `name`, `email` (UNIQUE), `password_hash`, `role`, `created_at`
- `washrooms`: `id`, `washroom_code` (UNIQUE), `washroom_name`, `building`, `floor`, `block`, `gender_category`, `accessibility`, `facilities` (JSON list), `operational_status`, `maintenance_notes`, `is_active`, `created_at`, `updated_at`
- `complaints`: `id`, `complaint_id` (UNIQUE), `user_id` (FK -> `users.id`), `reporter_name`, `washroom_id` (FK -> `washrooms.id`), `category`, `description`, `priority`, `status`, `admin_remarks`, `created_at`, `updated_at`
- `complaint_history`: `id`, `complaint_id` (FK -> `complaints.complaint_id`), `previous_status`, `new_status`, `remarks`, `updated_by`, `created_at`

Foreign key enforcement (`PRAGMA foreign_keys = ON`) is enabled on every SQLite connection.

---

## 5. REST API Reference

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/stats` | Public | Live SQLite statistics and recent complaints |
| `GET` | `/api/washrooms` | Public | List/filter washrooms (`building`, `floor`, `gender`, `status`) |
| `GET` | `/api/washrooms/<id>` | Public | Washroom details + unresolved complaints |
| `GET` | `/api/categories` | Public | All ten predefined maintenance issue categories |
| `POST` | `/api/complaints` | Public (CSRF) | Submit validated issue & generate unique Complaint ID |
| `GET` | `/api/complaints/<complaint_id>` | Public | Track complaint details and chronological status history |
| `GET` | `/api/auth/csrf-token` | Public | Retrieve session CSRF token |
| `GET` | `/api/auth/bootstrap-status` | Public | Check if first-run admin setup is needed |
| `POST` | `/api/auth/setup-admin` | One-time (CSRF) | Create initial hashed admin account if none exists |
| `POST` | `/api/auth/login` | Public (CSRF) | Administrator login (Werkzeug password verification) |
| `POST` | `/api/auth/logout` | Public (CSRF) | End administrator session |
| `GET` | `/api/auth/me` | Public | Inspect current authenticated administrator |
| `GET` | `/api/admin/stats` | Admin | Administrative KPI statistics |
| `GET` | `/api/admin/complaints` | Admin | Search & multi-filter all complaints |
| `PATCH` | `/api/admin/complaints/<id>` | Admin (CSRF) | Update status, priority, remarks & log audit history |
| `POST` | `/api/admin/washrooms` | Admin (CSRF) | Create washroom record with duplicate validation |
| `PUT` | `/api/admin/washrooms/<id>` | Admin (CSRF) | Update existing washroom record |
| `PATCH` | `/api/admin/washrooms/<id>/status` | Admin (CSRF) | Deactivate or reactivate washroom record |

---

## 6. Academic Documentation

- Full IPS Documentation (Sections A–O): `docs/IPS_ACADEMIC_DOCUMENTATION.md`
- 5–7 Minute Live Viva Demonstration & Q&A Guide: `docs/VIVA_DEMONSTRATION_GUIDE.md`
