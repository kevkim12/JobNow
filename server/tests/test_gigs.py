import psycopg
import pytest

import schema

GIG = {
    "subject": "Move a sofa",
    "location": "Brooklyn, NY",
    "description": "Two flights of stairs.",
    "price": 60,
    "category": "Moving",
}


def post(client, headers, **changes):
    return client.post("/gigs", json={**GIG, **changes}, headers=headers).json


def titles(client, query="", headers=None):
    return [g["subject"] for g in client.get(f"/gigs?{query}", headers=headers).json["items"]]


@pytest.mark.parametrize(
    "method, path",
    [
        ("post", "/gigs"),
        ("patch", "/gigs/1"),
        ("delete", "/gigs/1"),
        ("put", "/gigs/1/saved"),
        ("put", "/gigs/1/interest"),
        ("get", "/gigs/1/interests"),
        ("get", "/gigs?view=saved"),
        ("get", "/gigs?view=mine"),
        ("get", "/saved_jobs"),
        ("put", "/saved_jobs"),
        ("get", "/me"),
    ],
)
@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer forged"}])
def test_private_routes_need_a_valid_token(client, method, path, headers):
    response = getattr(client, method)(path, json={}, headers=headers)
    assert response.status_code == 401


def test_new_gig_is_returned_with_its_id_and_owner(client, account):
    gig = post(client, account(), name="Somebody Else")
    assert gig["id"] == 1 and gig["owned"] and gig["name"] == "Tess"
    assert client.get("/gigs").json["items"][0]["owned"] is False


@pytest.mark.parametrize(
    "change",
    [{"subject": " "}, {"price": "abc"}, {"price": -1}, {"price": "NaN"}, {"category": "x"}],
)
def test_gig_fields_are_validated(client, account, change):
    response = client.post("/gigs", json={**GIG, **change}, headers=account())
    assert response.status_code == 400


def test_search_filters_sort_and_pages(client, account):
    headers = account()
    post(client, headers, subject="Sofa", price=60, category="Moving")
    post(client, headers, subject="Lawn", price=20, category="Yard work", location="Austin")
    post(client, headers, subject="100% tidy", price=90, category="Cleaning")

    assert titles(client, "q=sofa") == ["Sofa"]
    assert titles(client, "q=%25") == ["100% tidy"]
    assert titles(client, "location=austin") == ["Lawn"]
    assert titles(client, "category=Cleaning") == ["100% tidy"]
    assert titles(client, "min_price=30&max_price=70") == ["Sofa"]
    assert titles(client, "sort=price_asc") == ["Lawn", "Sofa", "100% tidy"]
    page = client.get("/gigs?page=2&page_size=2").json
    assert (page["total"], [g["subject"] for g in page["items"]]) == (3, ["Sofa"])


@pytest.mark.parametrize("query", ["page=x", "sort=x", "view=x", "min_price=x"])
def test_bad_filters_are_rejected(client, query):
    assert client.get(f"/gigs?{query}").status_code == 400


def test_only_the_owner_can_change_a_gig(client, account):
    owner, other = account(), account("Other")
    gig = post(client, owner)
    url = f"/gigs/{gig['id']}"
    assert client.patch(url, json={"subject": "x"}, headers=other).status_code == 403
    assert client.delete(url, headers=other).status_code == 403
    assert client.get(f"{url}/interests", headers=other).status_code == 403


def test_filled_gigs_leave_the_public_list(client, account):
    owner = account()
    gig = post(client, owner)
    client.patch(f"/gigs/{gig['id']}", json={"status": "filled"}, headers=owner)
    assert titles(client) == []
    assert titles(client, "view=mine", owner) == [GIG["subject"]]


def test_saving_is_per_user(client, account):
    owner, other = account(), account("Other")
    post(client, owner)
    client.put("/gigs/1/saved", headers=owner)
    client.put("/gigs/1/saved", headers=owner)
    assert titles(client, "view=saved", owner) == [GIG["subject"]]
    assert titles(client, "view=saved", other) == []
    client.delete("/gigs/1/saved", headers=owner)
    assert titles(client, "view=saved", owner) == []


def test_poster_sees_who_is_interested(client, account):
    owner, other = account(), account("Other")
    post(client, owner)
    assert client.put("/gigs/1/interest", json={}, headers=owner).status_code == 400
    client.put("/gigs/1/interest", json={"message": "I can help"}, headers=other)

    [reply] = client.get("/gigs/1/interests", headers=owner).json
    assert (reply["email"], reply["message"]) == ("other@example.test", "I can help")
    assert client.get("/gigs", headers=owner).json["items"][0]["interest_count"] == 1
    assert "interest_count" not in client.get("/gigs", headers=other).json["items"][0]


def test_deleting_a_gig_removes_its_bookmarks_and_replies(client, account):
    owner, other = account(), account("Other")
    post(client, owner)
    client.put("/gigs/1/saved", headers=other)
    client.put("/gigs/1/interest", json={}, headers=other)
    assert client.delete("/gigs/1", headers=owner).status_code == 204
    assert client.put("/gigs/1/saved", headers=other).status_code == 404


def test_old_data_survives_migration(server):
    url = server.app.config["DATABASE_URL"]
    with psycopg.connect(url) as db:
        db.execute("DROP TABLE schema_migrations, reports, blocks, saved_job_searches, saved_searches, gig_photos, reviews, notifications, messages, conversations, saved_jobs, interests, saved_gigs, gigs, users")
        db.execute(schema.MIGRATIONS[0])
        db.execute(
            "INSERT INTO gigs (name, subject, location, description, price) "
            "VALUES ('A', 'Numeric', 'L', 'D', '25'), ('B', 'Words', 'L', 'D', 'ask me')"
        )
    schema.init_db(url)
    schema.init_db(url)  # applying again changes nothing

    items = server.app.test_client().get("/gigs?sort=price_asc").json["items"]
    assert [(g["name"], g["price"]) for g in items] == [("A", 25.0), ("B", None)]
