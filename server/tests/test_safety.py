import io

import psycopg
import pytest
from PIL import Image

GIG = {"subject": "Move a sofa", "location": "L", "description": "D", "price": 60}


@pytest.fixture
def pair(client, account):
    """Tess (1) posts a gig; Other (2) is someone else."""
    owner, other = account(), account("Other")
    client.post("/gigs", json=GIG, headers=owner)
    return owner, other


def sql(server, statement):
    with psycopg.connect(server.app.config["DATABASE_URL"]) as db:
        cursor = db.execute(statement)
        return cursor.fetchall() if cursor.description else None


def interest(client, headers, **body):
    return client.put("/gigs/1/interest", json=body, headers=headers)


def fill(client, owner):
    return client.patch(
        "/gigs/1", json={"status": "filled", "hired_user_id": 2}, headers=owner
    )


@pytest.mark.parametrize("blocker", [0, 1])
def test_blocking_stops_contact_both_ways(client, pair, blocker):
    owner, other = pair
    interest(client, other, message="hi")
    client.put(f"/users/{2 - blocker}/block", headers=pair[blocker])

    for who in pair:
        response = client.post("/conversations/1/messages", json={"body": "x"}, headers=who)
        assert response.status_code == 403
    assert client.get("/gigs", headers=other).json["total"] == 0
    assert interest(client, other).status_code == 403
    assert fill(client, owner).status_code == 400

    client.delete(f"/users/{2 - blocker}/block", headers=pair[blocker])
    assert client.get("/gigs", headers=other).json["total"] == 1


def test_reports_reach_administrators_only(server, client, pair):
    owner, other = pair
    body = {"kind": "gig", "id": 1, "reason": "Spam"}
    assert client.post("/reports", json=body, headers=other).status_code == 201
    assert client.post("/reports", json={**body, "id": 99}, headers=other).status_code == 404
    assert client.get("/admin/reports", headers=other).status_code == 403
    assert client.delete("/admin/gigs/1", headers=other).status_code == 403

    sql(server, "UPDATE users SET is_admin = TRUE WHERE id = 1")
    [report] = client.get("/admin/reports", headers=owner).json
    assert (report["reason"], report["reporter_name"]) == ("Spam", "Other")
    client.post(f"/admin/reports/{report['id']}/resolve", headers=owner)
    assert client.get("/admin/reports", headers=owner).json == []
    assert client.delete("/admin/users/2", headers=owner).status_code == 204
    assert client.get("/me", headers=other).status_code == 401


def test_deleting_an_account_removes_its_data(server, client, pair):
    owner, other = pair
    interest(client, other, message="hi")
    wrong = client.delete("/me", json={"password": "nope"}, headers=owner)
    assert wrong.status_code == 400
    right = client.delete("/me", json={"password": "Test-pass1!"}, headers=owner)
    assert right.status_code == 204
    for table in ("gigs", "conversations", "messages", "interests", "notifications"):
        assert sql(server, f"SELECT COUNT(*) FROM {table}") == [(0,)]


def test_a_hire_must_be_accepted(client, pair):
    owner, other = pair
    interest(client, other)
    fill(client, owner)
    assert client.get("/conversations/1", headers=other).json["hire_pending"] is True
    answer = lambda who, accept: client.post(
        "/conversations/1/hire", json={"accept": accept}, headers=who
    )
    assert answer(owner, True).status_code == 409
    assert answer(other, False).status_code == 204
    assert client.get("/gigs/1").json["status"] == "open"
    assert answer(other, True).status_code == 409
    assert client.get("/activity", headers=other).json[0]["stage"] == "waiting"

    fill(client, owner)
    assert client.get("/activity", headers=other).json[0]["stage"] == "offered"
    answer(other, True)
    assert client.get("/activity", headers=other).json[0]["stage"] == "hired"
    assert client.get("/users/2").json["completed"] == 1


def test_counteroffers_reach_the_poster(client, pair):
    owner, other = pair
    assert interest(client, other, offer=-1).status_code == 400
    interest(client, other, offer=75)
    assert client.get("/gigs/1/interests", headers=owner).json[0]["offer"] == 75.0
    assert client.get("/conversations/1", headers=owner).json["offer"] == 75.0


def test_past_gigs_leave_the_board(server, client, pair):
    owner, other = pair
    past = client.post("/gigs", json={**GIG, "needed_date": "2001-01-01"}, headers=owner)
    assert past.status_code == 400
    sql(server, "UPDATE gigs SET needed_date = '2001-01-01'")
    assert client.get("/gigs").json["total"] == 0
    assert client.get("/gigs?view=mine", headers=owner).json["items"][0]["expired"] is True
    assert interest(client, other).status_code == 400
    # The old date does not stop other edits.
    assert client.patch("/gigs/1", json={"subject": "New"}, headers=owner).status_code == 200


def test_email_is_verified_by_its_link(client, account, monkeypatch):
    links = []
    monkeypatch.setattr("accounts.send_verification", lambda _to, link: links.append(link))
    headers = account()
    assert client.get("/me", headers=headers).json["emailVerified"] is False
    token = links[0].split("#token=")[1]
    assert client.get("/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401
    assert client.post("/email/verify", json={"token": token}).status_code == 204
    assert client.get("/me", headers=headers).json["emailVerified"] is True
    assert client.post("/email/verify", json={"token": "bad"}).status_code == 400


def test_profiles_have_a_bio_and_picture(client, account):
    headers = account()
    client.patch("/me", json={"bio": "Hello", "skills": "Lifting"}, headers=headers)
    picture = io.BytesIO()
    Image.new("RGB", (900, 900), "teal").save(picture, "PNG")
    picture.seek(0)
    client.post("/me/avatar", data={"photo": (picture, "a.png")}, headers=headers)

    profile = client.get("/users/1").json
    assert (profile["bio"], profile["skills"], profile["has_avatar"]) == ("Hello", "Lifting", True)
    saved = Image.open(io.BytesIO(client.get("/users/1/avatar").data))
    assert saved.size == (400, 400)
    client.delete("/me/avatar", headers=headers)
    assert client.get("/users/1/avatar").status_code == 404


def test_older_messages_can_be_paged(client, pair):
    owner, other = pair
    interest(client, other, message="first")
    for number in range(55):
        sql_body = {"body": str(number)}
        sender = owner if number % 2 else other
        client.post("/conversations/1/messages", json=sql_body, headers=sender)
        client.application.extensions["rate_limits"].clear()
    latest = client.get("/conversations/1", headers=owner).json
    assert (len(latest["messages"]), latest["has_more"]) == (50, True)
    before = latest["messages"][0]["id"]
    older = client.get(f"/conversations/1/messages?before={before}", headers=owner).json
    assert (len(older["messages"]), older["has_more"]) == (6, False)
    assert older["messages"][0]["body"] == "first"
