import threading

import psycopg
import pytest

GIG = {"subject": "Move a sofa", "location": "L", "description": "D", "price": 60}


@pytest.fixture
def outbox(monkeypatch):
    sent = []
    monkeypatch.setattr("social.send_later", lambda emails: sent.extend(emails))
    return sent


@pytest.fixture
def people(server, client):
    """Two members with deliverable-looking addresses; the first owns a gig."""

    def join(name):
        login = {"email": f"{name.lower()}@mail.dev", "password": "Test-pass1!"}
        client.post("/signup", json={"name": name, **login})
        token = client.post("/login", json=login).json["token"]
        return {"Authorization": f"Bearer {token}"}

    owner, replier = join("Tess"), join("Other")
    with psycopg.connect(server.app.config["DATABASE_URL"]) as db:
        db.execute("UPDATE users SET email_verified = TRUE")
    client.post("/gigs", json=GIG, headers=owner)
    return owner, replier


def reply(client, headers, message="secret words"):
    client.put("/gigs/1/interest", json={"message": message}, headers=headers)


def test_the_poster_is_emailed_about_a_reply(server, client, people, outbox):
    reply(client, people[1])
    [(to, subject, body)] = outbox
    assert to == "tess@mail.dev"
    assert subject == "Other is interested in your gig"
    assert "/messages/1" in body and "/profile" in body
    assert "secret words" not in body


def test_unread_messages_send_one_email(client, people, outbox):
    owner, replier = people
    reply(client, replier)
    for body in ("one", "two"):
        client.post("/conversations/1/messages", json={"body": body}, headers=owner)
    assert [to for to, _, _ in outbox] == ["tess@mail.dev", "other@mail.dev"]


def test_replying_again_does_not_email_again(client, people, outbox):
    for _ in range(3):
        reply(client, people[1])
        client.delete("/gigs/1/interest", headers=people[1])
    assert len(outbox) == 1


def test_emails_can_be_turned_off(client, people, outbox):
    owner, replier = people
    response = client.patch("/me", json={"emailNotifications": False}, headers=owner)
    assert response.json["emailNotifications"] is False
    assert response.json["name"] == "Tess"
    reply(client, replier)
    assert outbox == []
    bad = client.patch("/me", json={"emailNotifications": "no"}, headers=owner)
    assert bad.status_code == 400


def test_reserved_addresses_are_skipped(client, account, outbox):
    owner, replier = account(), account("Other")
    client.post("/gigs", json=GIG, headers=owner)
    reply(client, replier)
    assert outbox == []


def test_a_mail_failure_does_not_break_the_request(server, client, people, monkeypatch):
    monkeypatch.setenv("SMTP_HOST", "127.0.0.1")
    monkeypatch.setenv("SMTP_PORT", "1")  # nothing listens here
    response = client.put("/gigs/1/interest", json={}, headers=people[1])
    assert response.status_code == 204
    # Let the sender finish while the settings above still apply.
    for thread in set(threading.enumerate()) - {threading.current_thread()}:
        thread.join(timeout=15)
