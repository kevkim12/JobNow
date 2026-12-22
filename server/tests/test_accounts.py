import psycopg
import pytest

USER = {"name": "Tess", "email": "tess@example.test", "password": "Test-pass1!"}


def test_password_is_stored_hashed(server, account):
    account()
    with psycopg.connect(server.app.config["DATABASE_URL"]) as db:
        stored = db.execute("SELECT password FROM users").fetchone()[0]
    assert stored.startswith("pbkdf2:sha256:")


@pytest.mark.parametrize(
    "change, message",
    [
        ({"name": "Other"}, "That email is already taken."),
        ({"email": "TESS@example.test", "name": "Other"}, "That email is already taken."),
        ({"email": "other@example.test"}, "That name is already taken."),
    ],
)
def test_signup_says_what_is_taken(client, change, message):
    client.post("/signup", json=USER)
    response = client.post("/signup", json={**USER, **change})
    assert (response.status_code, response.json["error"]) == (400, message)


@pytest.mark.parametrize(
    "change", [{"name": ""}, {"name": 5}, {"email": "nope"}, {"password": "weak"}]
)
def test_signup_validates_fields(client, change):
    assert client.post("/signup", json={**USER, **change}).status_code == 400


@pytest.mark.parametrize("path", ["/signup", "/login", "/password/reset"])
def test_bad_bodies_are_rejected(client, path):
    assert client.post(path, data="not json").status_code == 400


def test_login_is_rate_limited(client):
    wrong = {"email": USER["email"], "password": "wrong"}
    codes = [client.post("/login", json=wrong).status_code for _ in range(11)]
    assert codes == [401] * 10 + [429]


def test_profile_can_be_updated(client, account):
    headers = account()
    assert client.patch("/me", json={"name": "Tess Lee"}, headers=headers).status_code == 200
    assert client.get("/me", headers=headers).json["name"] == "Tess Lee"


def test_changing_password_ends_other_sessions(client, account):
    old = account()
    response = client.post(
        "/me/password",
        json={"currentPassword": USER["password"], "newPassword": "New-pass1!"},
        headers=old,
    )
    new = {"Authorization": f"Bearer {response.json['token']}"}
    assert client.get("/me", headers=old).status_code == 401
    assert client.get("/me", headers=new).status_code == 200


def test_expired_token_is_rejected(server, client, account):
    headers = account()
    server.app.config["TOKEN_MAX_AGE"] = -1
    assert client.get("/me", headers=headers).status_code == 401


def test_password_reset_link_works_once(server, client, account, monkeypatch):
    account()
    links = []
    monkeypatch.setattr("accounts.send_password_reset", lambda _to, link: links.append(link))

    known = client.post("/password/forgot", json={"email": USER["email"]})
    unknown = client.post("/password/forgot", json={"email": "no@example.test"})
    assert known.json == unknown.json
    assert len(links) == 1

    body = {"token": links[0].split("#token=")[1], "password": "Reset-pass1!"}
    assert client.post("/password/reset", json=body).status_code == 200
    assert client.post("/password/reset", json=body).status_code == 400
    login = {"email": USER["email"], "password": "Reset-pass1!"}
    assert client.post("/login", json=login).status_code == 200


def test_a_reset_token_cannot_be_used_to_log_in(client, account, monkeypatch):
    account()
    links = []
    monkeypatch.setattr("accounts.send_password_reset", lambda _to, link: links.append(link))
    client.post("/password/forgot", json={"email": USER["email"]})
    token = links[0].split("#token=")[1]
    assert client.get("/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401
