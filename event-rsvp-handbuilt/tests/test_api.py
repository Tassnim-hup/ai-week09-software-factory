from app import main
from tests.conftest import VALID_EVENT


def make_event(client, **overrides):
    res = client.post("/api/events", json={**VALID_EVENT, **overrides})
    assert res.status_code == 201, res.text
    return res.json()


def rsvp(client, event_id, name, email, status):
    return client.post(
        f"/api/events/{event_id}/rsvps",
        json={"name": name, "email": email, "status": status},
    )


# ---- Capacity enforcement -------------------------------------------------

def test_yes_rsvps_fill_capacity_then_event_full(client):
    ev = make_event(client, capacity=2)
    assert rsvp(client, ev["id"], "Ann", "ann@example.com", "yes").status_code == 201
    assert rsvp(client, ev["id"], "Ben", "ben@example.com", "yes").status_code == 201
    res = rsvp(client, ev["id"], "Cy", "cy@example.com", "yes")
    assert res.status_code == 409
    assert res.json()["detail"] == "Event full"


def test_no_rsvp_is_allowed_when_event_full(client):
    ev = make_event(client, capacity=1)
    assert rsvp(client, ev["id"], "Ann", "ann@example.com", "yes").status_code == 201
    assert rsvp(client, ev["id"], "Ben", "ben@example.com", "no").status_code == 201


def test_spots_left_and_yes_count_are_live(client):
    ev = make_event(client, capacity=3)
    rsvp(client, ev["id"], "Ann", "ann@example.com", "yes")
    rsvp(client, ev["id"], "Ben", "ben@example.com", "no")
    body = client.get(f"/api/events/{ev['id']}").json()
    assert body["yes_count"] == 1
    assert body["spots_left"] == 2


def test_cancelling_a_yes_frees_a_spot(client):
    ev = make_event(client, capacity=1)
    first = rsvp(client, ev["id"], "Ann", "ann@example.com", "yes").json()
    assert rsvp(client, ev["id"], "Ben", "ben@example.com", "yes").status_code == 409
    # Ann changes her answer to no (update of an existing RSVP -> 200)
    res = rsvp(client, ev["id"], "Ann", "ann@example.com", "no")
    assert res.status_code == 200
    assert rsvp(client, ev["id"], "Ben", "ben@example.com", "yes").status_code == 201


# ---- RSVP changes ---------------------------------------------------------

def test_same_email_changing_answer_updates_one_rsvp(client):
    ev = make_event(client, capacity=5)
    rsvp(client, ev["id"], "Ann", "ann@example.com", "yes")
    rsvp(client, ev["id"], "Ann", "ann@example.com", "no")
    body = client.get(f"/api/events/{ev['id']}").json()
    assert len(body["rsvps"]) == 1
    assert body["rsvps"][0]["status"] == "no"
    assert body["yes_count"] == 0


def test_resubmitting_yes_does_not_double_count_capacity(client):
    ev = make_event(client, capacity=2)
    rsvp(client, ev["id"], "Ann", "ann@example.com", "yes")
    rsvp(client, ev["id"], "Ann", "ann@example.com", "yes")
    body = client.get(f"/api/events/{ev['id']}").json()
    assert body["yes_count"] == 1
    assert body["spots_left"] == 1


def test_changing_yes_to_no_then_back_respects_capacity(client):
    ev = make_event(client, capacity=1)
    rsvp(client, ev["id"], "Ann", "ann@example.com", "yes")
    rsvp(client, ev["id"], "Ann", "ann@example.com", "no")
    res = rsvp(client, ev["id"], "Ann", "ann@example.com", "yes")
    assert res.status_code == 200
    assert client.get(f"/api/events/{ev['id']}").json()["spots_left"] == 0


def test_email_is_normalised_so_case_variants_are_one_rsvp(client):
    ev = make_event(client, capacity=5)
    rsvp(client, ev["id"], "Ann", "Ann@Example.com", "yes")
    res = rsvp(client, ev["id"], "Ann", "ann@example.com", "no")
    assert res.status_code == 200
    body = client.get(f"/api/events/{ev['id']}").json()
    assert len(body["rsvps"]) == 1
    assert body["rsvps"][0]["email"] == "ann@example.com"


def test_rsvp_to_unknown_event_is_404(client):
    res = rsvp(client, 9999, "Ann", "ann@example.com", "yes")
    assert res.status_code == 404


# ---- Validation -----------------------------------------------------------

def test_create_event_requires_title(client):
    assert client.post("/api/events", json={**VALID_EVENT, "title": ""}).status_code == 422


def test_create_event_rejects_whitespace_only_title(client):
    assert client.post("/api/events", json={**VALID_EVENT, "title": "   "}).status_code == 422


def test_create_event_rejects_non_positive_capacity(client):
    assert client.post("/api/events", json={**VALID_EVENT, "capacity": 0}).status_code == 422
    assert client.post("/api/events", json={**VALID_EVENT, "capacity": -3}).status_code == 422


def test_create_event_rejects_invalid_date(client):
    assert client.post("/api/events", json={**VALID_EVENT, "starts_at": "not-a-date"}).status_code == 422


def test_create_event_requires_location(client):
    assert client.post("/api/events", json={**VALID_EVENT, "location": ""}).status_code == 422


def test_rsvp_rejects_invalid_email(client):
    ev = make_event(client)
    assert rsvp(client, ev["id"], "Ann", "not-an-email", "yes").status_code == 422


def test_capacity_cannot_drop_below_current_yes_count(client):
    ev = make_event(client, capacity=3)
    rsvp(client, ev["id"], "Ann", "ann@example.com", "yes")
    rsvp(client, ev["id"], "Ben", "ben@example.com", "yes")
    res = client.put(f"/api/events/{ev['id']}", json={**VALID_EVENT, "capacity": 1})
    assert res.status_code == 409
    assert client.get(f"/api/events/{ev['id']}").json()["capacity"] == 3


def test_capacity_can_be_lowered_to_exactly_yes_count(client):
    ev = make_event(client, capacity=3)
    rsvp(client, ev["id"], "Ann", "ann@example.com", "yes")
    res = client.put(f"/api/events/{ev['id']}", json={**VALID_EVENT, "capacity": 1})
    assert res.status_code == 200
    assert res.json()["spots_left"] == 0


def test_rsvp_rejects_missing_name(client):
    ev = make_event(client)
    assert rsvp(client, ev["id"], "", "ann@example.com", "yes").status_code == 422


def test_rsvp_rejects_status_other_than_yes_or_no(client):
    ev = make_event(client)
    assert rsvp(client, ev["id"], "Ann", "ann@example.com", "maybe").status_code == 422


# ---- CRUD -----------------------------------------------------------------

def test_update_and_delete_event(client):
    ev = make_event(client)
    res = client.put(f"/api/events/{ev['id']}", json={**VALID_EVENT, "title": "Renamed"})
    assert res.status_code == 200
    assert res.json()["title"] == "Renamed"
    assert client.delete(f"/api/events/{ev['id']}").status_code == 204
    assert client.get(f"/api/events/{ev['id']}").status_code == 404


def test_delete_event_removes_its_rsvps(client):
    ev = make_event(client)
    rsvp(client, ev["id"], "Ann", "ann@example.com", "yes")
    client.delete(f"/api/events/{ev['id']}")
    conn = main.get_db()
    count = conn.execute("SELECT COUNT(*) FROM rsvps").fetchone()[0]
    conn.close()
    assert count == 0
