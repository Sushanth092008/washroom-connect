"""
Automated tests for All 10 Issue Categories, Observation 6, Submission Validation,
Persistence, Complaint Tracking, Admin Status Updates, Remarks, and History.
Covers Scenarios 6, 7, 8, 9, 10, 11, 14, 15, 16, 17.
"""

from database import ALLOWED_CATEGORIES


def test_all_ten_issue_categories_available(client):
    res = client.get("/api/categories")
    assert res.status_code == 200
    categories = res.get_json()["categories"]
    assert len(categories) == 10
    names = [c["name"] for c in categories]
    assert names == ALLOWED_CATEGORIES
    primary = [c for c in categories if c["is_primary_observation"]]
    assert len(primary) == 1
    assert primary[0]["name"] == "No Hooks or Holders Inside Cubicles"


def test_complaint_submission_unique_ids_and_persistence(client, csrf_headers):
    payload_1 = {
        "reporter_name": "Student One",
        "washroom_id": 2,
        "category": "No Hooks or Holders Inside Cubicles",
        "description": "Missing backpack hook inside Cubicle #3 in Block A Ground West.",
        "priority": "High",
    }
    res1 = client.post("/api/complaints", json=payload_1, headers=csrf_headers)
    assert res1.status_code == 201
    cid1 = res1.get_json()["complaint"]["complaint_id"]

    payload_2 = {
        "reporter_name": "Student Two",
        "washroom_id": 2,
        "category": "Slippery Floors",
        "description": "Wet floor near sink counter causing slip hazard for students.",
        "priority": "Low",  # Should auto-elevate to High
    }
    res2 = client.post("/api/complaints", json=payload_2, headers=csrf_headers)
    assert res2.status_code == 201
    comp2 = res2.get_json()["complaint"]
    assert comp2["complaint_id"] != cid1
    assert comp2["priority"] == "High"

    # Persistence + Tracking verification
    track = client.get(f"/api/complaints/{cid1}")
    assert track.status_code == 200
    tracked = track.get_json()["complaint"]
    assert tracked["category"] == "No Hooks or Holders Inside Cubicles"
    assert len(tracked["history"]) == 1


def test_invalid_complaint_submissions_rejected(client, csrf_headers):
    bad_category = client.post(
        "/api/complaints",
        json={
            "reporter_name": "Student",
            "washroom_id": 1,
            "category": "Unknown Category",
            "description": "Valid length description here.",
            "priority": "Medium",
        },
        headers=csrf_headers,
    )
    assert bad_category.status_code == 400

    short_desc = client.post(
        "/api/complaints",
        json={
            "reporter_name": "Student",
            "washroom_id": 1,
            "category": "No Mirrors",
            "description": "Short",
            "priority": "Low",
        },
        headers=csrf_headers,
    )
    assert short_desc.status_code == 400


def test_admin_can_view_update_status_save_remarks_and_keep_history(admin_client):
    client, headers = admin_client

    list_res = client.get("/api/admin/complaints")
    assert list_res.status_code == 200
    assert list_res.get_json()["total"] >= 10

    update_res = client.patch(
        "/api/admin/complaints/WC-2026-1003",
        json={
            "status": "In Progress",
            "priority": "Critical",
            "admin_remarks": "Housekeeping deployed caution cones and mop crew.",
        },
        headers=headers,
    )
    assert update_res.status_code == 200
    updated = update_res.get_json()["complaint"]
    assert updated["status"] == "In Progress"
    assert updated["priority"] == "Critical"
    assert "caution cones" in updated["admin_remarks"]
    assert len(updated["history"]) >= 2
    assert updated["history"][-1]["new_status"] == "In Progress"


def test_complaint_rejects_malformed_json_nulls_and_boolean_ids(client, csrf_headers):
    malformed = client.post(
        "/api/complaints",
        data="{bad json",
        content_type="application/json",
        headers=csrf_headers,
    )
    assert malformed.status_code == 400
    assert "error" in malformed.get_json()

    null_reporter = client.post(
        "/api/complaints",
        json={
            "reporter_name": None,
            "washroom_id": 1,
            "category": "No Mirrors",
            "description": "Mirror above washbasin is cracked.",
            "priority": "Low",
        },
        headers=csrf_headers,
    )
    assert null_reporter.status_code == 400

    null_desc = client.post(
        "/api/complaints",
        json={
            "reporter_name": "Student",
            "washroom_id": 1,
            "category": "No Mirrors",
            "description": None,
            "priority": "Low",
        },
        headers=csrf_headers,
    )
    assert null_desc.status_code == 400

    bool_id = client.post(
        "/api/complaints",
        json={
            "reporter_name": "Student",
            "washroom_id": True,
            "category": "No Mirrors",
            "description": "Mirror above washbasin is cracked.",
            "priority": "Low",
        },
        headers=csrf_headers,
    )
    assert bool_id.status_code == 400

    oversized_desc = client.post(
        "/api/complaints",
        json={
            "reporter_name": "Student",
            "washroom_id": 1,
            "category": "No Mirrors",
            "description": "A" * 1001,
            "priority": "Low",
        },
        headers=csrf_headers,
    )
    assert oversized_desc.status_code == 400


def test_admin_remarks_over_1000_chars_rejected_not_truncated(admin_client):
    client, headers = admin_client
    before = client.get("/api/complaints/WC-2026-1003").get_json()["complaint"]["admin_remarks"]

    res = client.patch(
        "/api/admin/complaints/WC-2026-1003",
        json={
            "status": "Under Review",
            "priority": "High",
            "admin_remarks": "R" * 1001,
        },
        headers=headers,
    )
    assert res.status_code == 400
    assert "1000" in res.get_json()["error"]

    after = client.get("/api/complaints/WC-2026-1003").get_json()["complaint"]["admin_remarks"]
    assert after == before


def test_public_endpoints_do_not_expose_reporter_name_or_hashes(client, csrf_headers, admin_client):
    # 1. POST /api/complaints response
    create_res = client.post(
        "/api/complaints",
        json={
            "reporter_name": "Private Student Name",
            "washroom_id": 1,
            "category": "No Hooks or Holders Inside Cubicles",
            "description": "Hook missing inside cubicle door near window.",
            "priority": "High",
        },
        headers=csrf_headers,
    )
    assert create_res.status_code == 201
    created = create_res.get_json()["complaint"]
    cid = created["complaint_id"]
    assert "reporter_name" not in created
    assert "user_id" not in created
    assert "password_hash" not in created

    # 2. GET /api/complaints/<id>
    tracked = client.get(f"/api/complaints/{cid}").get_json()["complaint"]
    assert "reporter_name" not in tracked
    assert "user_id" not in tracked

    # 3. GET /api/dashboard/stats
    stats = client.get("/api/dashboard/stats").get_json()
    for item in stats["recent_complaints"]:
        assert "reporter_name" not in item
        assert "user_id" not in item

    # 4. GET /api/washrooms/1
    wr = client.get("/api/washrooms/1").get_json()
    for item in wr["unresolved_complaints"]:
        assert "reporter_name" not in item
        assert "user_id" not in item

    # 5. Authenticated admin view still sees reporter_name for follow-up
    auth_client, _ = admin_client
    admin_list = auth_client.get("/api/admin/complaints").get_json()["complaints"]
    matching = [c for c in admin_list if c["complaint_id"] == cid]
    assert len(matching) == 1
    assert matching[0]["reporter_name"] == "Private Student Name"


def test_complaint_integrity_error_returns_clean_409(client, csrf_headers, monkeypatch):
    import routes.complaints as complaints_module

    # Force a duplicate complaint_id collision to exercise sqlite3.IntegrityError handling
    monkeypatch.setattr(
        complaints_module, "generate_unique_complaint_id", lambda _conn: "WC-2026-1001"
    )
    res = client.post(
        "/api/complaints",
        json={
            "reporter_name": "Collision Tester",
            "washroom_id": 1,
            "category": "Faulty Flushes",
            "description": "Flush handle sticks open after pressing.",
            "priority": "High",
        },
        headers=csrf_headers,
    )
    assert res.status_code == 409
    assert "error" in res.get_json()
