import pytest

import schema

GIG = {"subject": "Move a sofa", "location": "L", "description": "D", "price": 60}


@pytest.fixture
def thread(client, account):
    """A gig by Tess with a reply from Other, plus an unrelated member."""
    owner, replier, stranger = account(), account("Other"), account("Nosy")
    client.post("/gigs", json=GIG, headers=owner)
    client.put("/gigs/1/interest", json={"message": "I can help"}, headers=replier)
    return owner, replier, stranger


def get(client, url, headers=None):
    return client.get(url, headers=headers).json


def test_a_reply_starts_a_conversation_and_notifies_the_poster(client, thread):
    owner, replier, _ = thread
    notes = get(client, "/notifications", owner)
    assert (notes["unread"], notes["unread_messages"]) == (1, 1)
    assert notes["items"][0]["kind"] == "interest"
    [conversation] = get(client, "/conversations", owner)
    assert (conversation["other_name"], conversation["last_message"]) == ("Other", "I can help")
    assert get(client, "/gigs", replier)["items"][0]["conversation_id"] == conversation["id"]


def test_messages_are_exchanged_and_marked_read(client, thread):
    owner, replier, _ = thread
    for body in ("Great", "Saturday?"):
        client.post("/conversations/1/messages", json={"body": body}, headers=owner)

    notes = get(client, "/notifications", replier)
    assert (notes["unread"], notes["unread_messages"]) == (1, 2)

    opened = get(client, "/conversations/1", replier)
    assert [(m["body"], m["mine"]) for m in opened["messages"]] == [
        ("I can help", True), ("Great", False), ("Saturday?", False)
    ]
    notes = get(client, "/notifications", replier)
    assert (notes["unread"], notes["unread_messages"]) == (0, 0)


@pytest.mark.parametrize(
    "method, path",
    [("get", "/conversations/1"), ("post", "/conversations/1/messages"),
     ("post", "/conversations/1/review")],
)
def test_outsiders_cannot_reach_a_conversation(client, thread, method, path):
    stranger = thread[2]
    body = {"body": "hi", "rating": 5}
    assert getattr(client, method)(path, json=body, headers=stranger).status_code == 404
    assert getattr(client, method)(path, json=body).status_code == 401
    assert get(client, "/conversations", stranger) == []


@pytest.mark.parametrize("body", ["", "   ", "x" * 1001, 5])
def test_messages_are_validated(client, thread, body):
    response = client.post("/conversations/1/messages", json={"body": body}, headers=thread[0])
    assert response.status_code == 400


def test_only_someone_who_replied_can_be_hired(client, thread):
    owner = thread[0]
    for hired in (1, 3, "2", True, 10**12):
        response = client.patch(
            "/gigs/1", json={"status": "filled", "hired_user_id": hired}, headers=owner
        )
        assert response.status_code == 400


def test_both_sides_review_each_other_once(client, thread):
    owner, replier, _ = thread
    review = {"rating": 5, "comment": "Great"}
    url = "/conversations/1/review"
    assert client.post(url, json=review, headers=owner).status_code == 403

    client.patch("/gigs/1", json={"status": "filled", "hired_user_id": 2}, headers=owner)
    assert get(client, "/notifications", replier)["items"][0]["kind"] == "hired"
    assert get(client, "/conversations/1", owner)["can_review"] is False
    accepted = client.post("/conversations/1/hire", json={"accept": True}, headers=replier)
    assert accepted.status_code == 204
    assert get(client, "/conversations/1", owner)["can_review"] is True

    assert client.post(url, json={"rating": 6}, headers=owner).status_code == 400
    assert client.post(url, json=review, headers=owner).status_code == 201
    assert client.post(url, json=review, headers=owner).status_code == 403
    assert client.post(url, json={"rating": 3}, headers=replier).status_code == 201

    profile = get(client, "/users/2")
    assert (profile["rating"], profile["review_count"]) == (5.0, 1)
    assert "email" not in profile and "email" not in profile["reviews"][0]


def test_reviews_survive_deleting_the_gig(client, thread):
    owner, replier, _ = thread
    client.patch("/gigs/1", json={"status": "filled", "hired_user_id": 2}, headers=owner)
    client.post("/conversations/1/hire", json={"accept": True}, headers=replier)
    client.post("/conversations/1/review", json={"rating": 1}, headers=replier)
    client.delete("/gigs/1", headers=owner)
    assert get(client, "/users/1")["review_count"] == 1
    assert get(client, "/conversations", owner) == []


def test_earlier_replies_become_conversations(server):
    import psycopg

    url = server.app.config["DATABASE_URL"]
    with psycopg.connect(url) as db:
        db.execute(
            "DROP TABLE schema_migrations, reports, blocks, saved_job_searches, saved_searches, gig_photos, reviews, notifications, messages, "
            "conversations, saved_jobs, interests, saved_gigs, gigs, users"
        )
        db.execute(schema.MIGRATIONS[0])
        db.execute(schema.MIGRATIONS[1])
        db.execute("CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY)")
        db.execute("INSERT INTO schema_migrations VALUES (1), (2)")
        db.execute("INSERT INTO users (name, email, password) VALUES ('A','a@x.test','x'), ('B','b@x.test','x')")
        db.execute("INSERT INTO gigs (user_id, name, subject, location, description) VALUES (1,'','S','L','D')")
        db.execute("INSERT INTO interests (user_id, gig_id, message) VALUES (2, 1, 'hello')")
    schema.init_db(url)
    with psycopg.connect(url) as db:
        assert db.execute("SELECT sender_id, body FROM messages").fetchall() == [(2, "hello")]
