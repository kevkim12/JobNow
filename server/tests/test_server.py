import sqlite3

import pytest

USER = {"name": "Tess", "email": "tess@example.test", "password": "Test-pass1!"}
GIG = {"name": "T", "subject": "S", "location": "L", "description": "D", "price": "5"}


def log_in(client, user=USER):
    client.post("/signup", json=user)
    token = client.post("/login", json=user).json["token"]
    return {"Authorization": f"Bearer {token}"}


def stored_passwords(server):
    with sqlite3.connect(server.DATABASE) as db:
        return [row[0] for row in db.execute("SELECT password FROM users")]


def test_password_is_stored_hashed(server, client):
    log_in(client)
    assert stored_passwords(server)[0].startswith("pbkdf2:sha256:")


def test_wrong_password_is_rejected(client):
    client.post("/signup", json=USER)
    response = client.post("/login", json={**USER, "password": "wrong"})
    assert response.status_code == 401


def test_plaintext_password_is_migrated(server, client):
    with sqlite3.connect(server.DATABASE) as db:
        db.execute(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            (USER["name"], USER["email"], USER["password"]),
        )
    server.init_db(server.DATABASE)

    assert stored_passwords(server)[0].startswith("pbkdf2:sha256:")
    assert client.post("/login", json=USER).status_code == 200


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer forged"}])
@pytest.mark.parametrize(
    "method, path",
    [
        ("post", "/gigs"),
        ("post", "/save_gig"),
        ("get", "/saved_gigs?gig_id=1"),
        ("get", "/load_saved"),
    ],
)
def test_protected_routes_need_a_valid_token(client, method, path, headers):
    response = getattr(client, method)(path, json={}, headers=headers)
    assert response.status_code == 401


def test_expired_token_is_rejected(server, client):
    headers = log_in(client)
    server.TOKEN_MAX_AGE = -1
    assert client.get("/load_saved", headers=headers).status_code == 401


def test_bookmarks_belong_to_the_token_owner(client):
    tess = log_in(client)
    other = log_in(client, {**USER, "name": "Other", "email": "other@example.test"})
    client.post("/gigs", json=GIG, headers=tess)

    # A userId in the request body must not override the token.
    client.post("/save_gig", json={"userId": 2, "gigId": 1}, headers=tess)

    assert len(client.get("/load_saved", headers=tess).json) == 1
    assert client.get("/load_saved?user_id=1", headers=other).json == []


@pytest.mark.parametrize("field", ["name", "email"])
def test_signup_rejects_duplicates(client, field):
    client.post("/signup", json=USER)
    second = {**USER, "name": "Other", "email": "other@example.test"}
    second[field] = USER[field]
    assert client.post("/signup", json=second).status_code == 400


def test_created_gig_is_listed_publicly(client):
    client.post("/gigs", json=GIG, headers=log_in(client))
    assert client.get("/gigs").json == [{"id": 1, **GIG}]


def test_saving_twice_removes_the_bookmark(client):
    headers = log_in(client)
    client.post("/gigs", json=GIG, headers=headers)

    def toggle():
        return client.post("/save_gig", json={"gigId": 1}, headers=headers)

    def is_saved():
        return client.get("/saved_gigs?gig_id=1", headers=headers).json["saved"]

    assert toggle().status_code == 201
    assert is_saved() is True
    assert toggle().status_code == 200
    assert is_saved() is False
