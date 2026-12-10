# Washroom Connect — Final Demonstration & Viva Guide

---

## 1. Project Abstract

**Washroom Connect** is a Smart Campus Washroom Locator and Facility Management System developed for B.Tech CSE Introduction to Problem Solving (IPS). Using a **Python Flask** backend, **SQLite** relational database, and a responsive web interface, the platform translates ten campus research observations into ten predefined maintenance issue categories (highlighting *No Hooks or Holders Inside Cubicles* as the **Primary Research Finding**). Students can locate campus washrooms by building and floor, inspect available facilities and operational status, independently select and report maintenance issues with category-recommended priority levels, and track complaint resolution via unique tracking IDs. Authenticated campus administrators use a protected console to filter complaints, review and adjust priorities, update resolution statuses, log maintenance remarks, and manage washroom records.

---

## 2. 5–7 Minute Practical Demonstration Sequence (19 Steps)

1. **Introduce the project:** State the title (*Washroom Connect — Smart Campus Washroom Locator & Facility Management System*) and tagline (*Find. Check. Report.*).
2. **Explain the real-world problem:** Students struggle to find accessible washrooms across buildings, and broken facilities remain unfixed due to lack of structured reporting.
3. **Present the ten research challenges:** Point to the **Understanding Campus Washroom Challenges** section on the homepage showing Issue Category 01 through Issue Category 10 (fixtures, jet sprays, mirrors, locks, soap, hooks, flushes, slippery floors, dustbins/tissues, odour) and their recommended priorities.
4. **Explain Primary Research Finding (Observation 6):** Explain why *No Hooks or Holders Inside Cubicles* (Issue Category 06) is our IPS **Primary Research Finding**—students carrying laptops and backpacks need clean, safe places to hang belongings inside cubicles—while noting that students can independently report any of the ten categories.
5. **Open Washroom Connect:** Show the clean orange, white, and charcoal interface on `http://127.0.0.1:5000`.
6. **Demonstrate the Student Dashboard:** Point out that all counts (registered washrooms, buildings, pending/resolved complaints) are calculated dynamically from SQLite via `/api/dashboard/stats`.
7. **Find a washroom by Building and Floor:** Open the **Washroom Locator**, select *Academic Block A (Demo)* -> *Ground Floor*.
8. **View Washroom Details:** Open *Block A Ground West Washroom (`WR-A-G02`)* and point out its facility checklist, accessibility status, maintenance note, and missing *Cubicle Hooks*.
9. **Report an Issue (Demonstrating Issue Category 06):** Click **Report an Issue**, explain how students independently choose under **Select an Issue Category** and see each category's **Recommended Priority**, select *Issue Category 06: No Hooks or Holders Inside Cubicles*, enter a display name and clear description, and submit.
10. **Show the generated Complaint ID:** Highlight the newly generated unique ID (e.g., `WC-2026-XXXX`).
11. **Track the complaint:** Click **Track This Complaint** and show the initial `Submitted` status and timestamp in the timeline.
12. **Log in as Administrator:** Open **Admin**, sign in with the administrator account created via `seed.py` or first-run setup.
13. **View the submitted complaint:** Show the new complaint inside the Admin Complaints table and demonstrate filters (Building, Status, Priority, Category).
14. **Update status to In Progress:** Select the complaint, change its status to **In Progress**.
15. **Add a maintenance remark:** Enter *"Stainless steel cubicle hooks assigned to carpentry team for installation today."* and click **Save**.
16. **Show the updated status:** Return to **Track Complaint**, search the same Complaint ID, and show the updated `In Progress` stage plus the new timestamped timeline entry.
17. **Explain the Flask backend:** Briefly show `app.py` and the modular blueprints inside `routes/` (`auth.py`, `washrooms.py`, `complaints.py`, `admin.py`).
18. **Explain SQLite persistence:** Show `database.py` (the 4 tables + `PRAGMA foreign_keys = ON`) and explain that data remains saved even after restarting Flask.
19. **Explain algorithms & Python concepts:** Summarize how validation, safety auto-flagging (`Slippery Floors`, `Malfunctioning Door Locks`), parameterized queries, and `pytest` tests work.

---

## 3. Beginner-Friendly Viva Questions & Answers

**Q1: Why did you choose Python Flask and SQLite for this project?**  
*Answer:* Flask is lightweight, modular, and easy to understand for first-year B.Tech students while still supporting real REST APIs, sessions, and security features. SQLite stores all tables persistently in a single local file (`instance/washroom.db`) without needing a separate database server installation.

**Q2: How do you prevent SQL Injection in your database queries?**  
*Answer:* Every SQL query in `database.py` and `routes/*.py` uses parameterized `?` placeholders instead of string concatenation, so SQLite always treats user input strictly as data rather than executable SQL code.

**Q3: How are administrator passwords protected?**  
*Answer:* Passwords are never stored in plaintext and never hardcoded in frontend or backend source files. On the Flask server, passwords are salted and hashed with Werkzeug's `generate_password_hash()` and verified with `check_password_hash()`.

**Q4: How do you prevent a student from calling admin APIs directly?**  
*Answer:* Every route in `routes/admin.py` is protected by the `@admin_required` decorator, which checks the server-side Flask session for `role == 'admin'`. Unauthenticated or non-admin requests receive HTTP `401 Unauthorized`.

**Q5: What happens when a student reports a slippery floor or broken door lock?**  
*Answer:* Both the frontend and the Flask backend recognize *Slippery Floors* and *Malfunctioning Door Locks* as safety concerns and automatically ensure their priority is elevated to at least `High` (or `Critical`) so administrators notice them immediately.

**Q6: How does complaint status history work in SQLite?**  
*Answer:* Whenever a complaint is created or updated by an administrator, the backend inserts a new row into the `complaint_history` table linked by a foreign key (`complaint_id`) storing the previous status, new status, remarks, who updated it, and the UTC timestamp.

**Q7: How did you verify that your application works correctly?**  
*Answer:* We wrote automated tests using `pytest` and Flask's `test_client` in `tests/` (`test_auth.py`, `test_washrooms.py`, `test_complaints.py`) using a temporary SQLite database per test so every test is isolated and repeatable.
