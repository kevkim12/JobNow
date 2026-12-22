import hashlib
from functools import wraps

from flask import current_app, g, request
from itsdangerous import BadSignature, URLSafeTimedSerializer
from werkzeug.security import generate_password_hash

from db import get_db
from validation import fail


def hash_password(password):
    return generate_password_hash(password, method="pbkdf2:sha256")


def _serializer(salt):
    return URLSafeTimedSerializer(current_app.secret_key, salt=salt)


def _fingerprint(password_hash):
    """Ties a token to the current password, so changing it revokes the token."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def make_token(user, salt="auth-token"):
    return _serializer(salt).dumps([user["id"], _fingerprint(user["password"])])


def user_from_token(token, max_age, salt="auth-token"):
    try:
        user_id, fingerprint = _serializer(salt).loads(token, max_age=max_age)
    except (BadSignature, TypeError, ValueError):  # BadSignature covers expiry
        return None
    user = get_db().execute("SELECT * FROM users WHERE id = %s", (user_id,)).fetchone()
    if not user or _fingerprint(user["password"]) != fingerprint:
        return None
    return user


def current_user():
    """The logged-in user, or None for an anonymous request.

    A token that is present but no longer valid is rejected, so the client
    learns that its session ended.
    """
    header = request.headers.get("Authorization")
    if not header:
        return None
    scheme, _, token = header.partition(" ")
    user = None
    if scheme == "Bearer" and token:
        user = user_from_token(token, current_app.config["TOKEN_MAX_AGE"])
    if not user:
        fail("Please log in again.", 401)
    return user


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        g.user = current_user()
        if not g.user:
            fail("Please log in.", 401)
        return view(*args, **kwargs)

    return wrapped
