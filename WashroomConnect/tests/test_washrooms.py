"""
Automated tests for Pages, Student Dashboard, Washroom Locator, Details, and Admin CRUD.
Covers Scenarios 1, 2, 3, 4, 5, 19.
"""


def test_homepage_and_student_dashboard_load(client):
    home = client.get("/")
    assert home.status_code == 200
    assert b"Campus Washroom Facilities, Made Easier." in home.data

    dash = client.get("/dashboard")
    assert dash.status_code == 200

    stats = client.get("/api/dashboard/stats")
    assert stats.status_code == 200
    payload = stats.get_json()
    assert payload["total_washrooms"] >= 8
    assert payload["total_buildings"] >= 4
    assert payload["total_complaints"] >= 10


def test_building_and_floor_filters_work(client):
    all_res = client.get("/api/washrooms").get_json()
    assert len(all_res["buildings"]) >= 4

    b_res = client.get("/api/washrooms?building=Academic+Block+A+(Demo)").get_json()
    assert len(b_res["washrooms"]) >= 2
    assert all(w["building"] == "Academic Block A (Demo)" for w in b_res["washrooms"])

    f_res = client.get(
        "/api/washrooms?building=Academic+Block+A+(Demo)&floor=Ground+Floor"
    ).get_json()
    assert len(f_res["washrooms"]) >= 1
    assert all(w["floor"] == "Ground Floor" for w in f_res["washrooms"])


def test_washroom_details_and_invalid_id(client):
    res = client.get("/api/washrooms/1")
    assert res.status_code == 200
    data = res.get_json()
    assert "washroom" in data
    assert isinstance(data["washroom"]["facilities"], list)
    assert "unresolved_complaints" in data

    missing = client.get("/api/washrooms/999999")
    assert missing.status_code == 404


def test_admin_can_create_update_and_prevent_duplicate_washrooms(admin_client):
    client, headers = admin_client
    payload = {
        "washroom_code": "WR-D-301",
        "washroom_name": "Design Center Third Floor Washroom",
        "building": "Design Center (Demo)",
        "floor": "3rd Floor",
        "block": "North Wing",
        "gender_category": "All-Gender / Accessible",
        "accessibility": "Wheelchair Accessible + Grab Bars",
        "facilities": ["Jet Sprays", "Mirrors", "Cubicle Hooks"],
        "operational_status": "Operational",
        "maintenance_notes": "Newly commissioned sample record.",
    }

    create_res = client.post("/api/admin/washrooms", json=payload, headers=headers)
    assert create_res.status_code == 201
    created_id = create_res.get_json()["washroom"]["id"]

    # Duplicate prevention
    dup_res = client.post("/api/admin/washrooms", json=payload, headers=headers)
    assert dup_res.status_code == 409

    # Update washroom
    payload["operational_status"] = "Maintenance Scheduled"
    upd_res = client.put(f"/api/admin/washrooms/{created_id}", json=payload, headers=headers)
    assert upd_res.status_code == 200
    assert upd_res.get_json()["washroom"]["operational_status"] == "Maintenance Scheduled"


def test_washroom_max_length_and_facilities_validation(admin_client):
    client, headers = admin_client
    base = {
        "washroom_code": "WR-VAL-101",
        "washroom_name": "Validation Wing Washroom",
        "building": "Validation Block (Demo)",
        "floor": "1st Floor",
        "block": "East Wing",
        "gender_category": "All-Gender / Accessible",
        "accessibility": "Wheelchair Accessible",
        "facilities": ["Mirrors", "Cubicle Hooks"],
        "operational_status": "Operational",
        "maintenance_notes": "Normal notes.",
    }

    # Oversized washroom_code (> 32 chars)
    bad_code = {**base, "washroom_code": "WR-" + "X" * 35}
    assert client.post("/api/admin/washrooms", json=bad_code, headers=headers).status_code == 400

    # Oversized washroom_name (> 120 chars)
    bad_name = {**base, "washroom_name": "N" * 121}
    assert client.post("/api/admin/washrooms", json=bad_name, headers=headers).status_code == 400

    # Oversized maintenance_notes (> 500 chars)
    bad_notes = {**base, "maintenance_notes": "M" * 501}
    assert client.post("/api/admin/washrooms", json=bad_notes, headers=headers).status_code == 400

    # Invalid facilities: string instead of list
    str_fac = {**base, "facilities": "Mirrors, Soap"}
    assert client.post("/api/admin/washrooms", json=str_fac, headers=headers).status_code == 400

    # Invalid facilities: non-string element
    int_fac = {**base, "facilities": ["Mirrors", 42]}
    assert client.post("/api/admin/washrooms", json=int_fac, headers=headers).status_code == 400

    # Invalid facilities: > 25 items
    many_fac = {**base, "facilities": [f"Item {i}" for i in range(26)]}
    assert client.post("/api/admin/washrooms", json=many_fac, headers=headers).status_code == 400


def test_washroom_status_toggle_strict_active_flag_and_health(client, admin_client):
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.get_json()["status"] == "ok"

    auth_client, headers = admin_client

    for bad_flag in ("false", "1", None, 2, -1, []):
        res = auth_client.patch(
            "/api/admin/washrooms/1/status",
            json={"is_active": bad_flag},
            headers=headers,
        )
        assert res.status_code == 400

    deactivate = auth_client.patch(
        "/api/admin/washrooms/1/status",
        json={"is_active": False},
        headers=headers,
    )
    assert deactivate.status_code == 200
    assert deactivate.get_json()["washroom"]["is_active"] == 0

    reactivate = auth_client.patch(
        "/api/admin/washrooms/1/status",
        json={"is_active": 1},
        headers=headers,
    )
    assert reactivate.status_code == 200
    assert reactivate.get_json()["washroom"]["is_active"] == 1
