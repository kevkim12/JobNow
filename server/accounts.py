import smtplib

import psycopg
from flask import Blueprint, current_app, g, jsonify, make_response, request
from werkzeug.security import check_password_hash

from auth import hash_password, login_required, make_token, user_from_token
from db import get_db
from mail import send_password_reset, send_verification
from photos import MAX_UPLOAD, reencode
from ratelimit import limit
from safety import delete_member
from validation import (
    email_field,
    fail,
    json_body,
    name_field,
    password_field,
    text,
)

accounts = Blueprint("accounts", __name__)

RESET_MAX_AGE = 60 * 60  # seconds


def public_user(user):
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "emailNotifications": user["email_notifications"],
        "emailVerified": user["email_verified"],
        "isAdmin": user["is_admin"],
        "bio": user["bio"],
        "skills": user["skills"],
        "hasAvatar": user["avatar"] is not None,
    }


def send_verification_link(user):
    token = make_token(user, salt="verify-email")
    send_verification(
        user["email"], f"{current_app.config['CLIENT_URL']}/verify-email#token={token}"
    )


def taken_message(error):
    """Say which unique column was already in use."""
    column = "email" if "email" in (error.diag.constraint_name or "") else "name"
    return f"That {column} is already taken."


@accounts.post("/signup")
def signup():
    limit("signup", 10, 3600)
    data = json_body()
    name, email, password = name_field(data), email_field(data), password_field(data)
    db = get_db()
    try:
        if db.execute("SELECT 1 FROM users WHERE lower(email) = %s", (email,)).fetchone():
            fail("That email is already taken.")
        user = db.execute(
            "INSERT INTO users (name, email, password) VALUES (%s, %s, %s) "
            "RETURNING *",
            (name, email, hash_password(password)),
        ).fetchone()
        db.commit()
        send_verification_link(user)
    except psycopg.errors.UniqueViolation as error:
        fail(taken_message(error))
    return jsonify({"message": "User created successfully"}), 201


@accounts.post("/login")
def login():
    data = json_body()
    email = text(data, "email", "Email", 254).lower()
    password = data.get("password")
    if not isinstance(password, str):
        fail("Password is required.")
    limit("login", 10, 300, email)
    user = get_db().execute(
        "SELECT * FROM users WHERE lower(email) = %s", (email,)
    ).fetchone()
    if not user or not check_password_hash(user["password"], password):
        fail("Wrong email or password.", 401)
    return jsonify({"token": make_token(user), "user": public_user(user)})


@accounts.get("/me")
@login_required
def me():
    return jsonify(public_user(g.user))


@accounts.patch("/me")
@login_required
def update_me():
    data = json_body()
    name = name_field(data) if "name" in data else g.user["name"]
    emails = data.get("emailNotifications", g.user["email_notifications"])
    if not isinstance(emails, bool):
        fail("emailNotifications must be true or false.")
    bio = text({"bio": data.get("bio", g.user["bio"])}, "bio", "About you", 500, False)
    skills = text(
        {"skills": data.get("skills", g.user["skills"])}, "skills", "Skills", 200, False
    )
    db = get_db()
    try:
        user = db.execute(
            "UPDATE users SET name = %s, email_notifications = %s, bio = %s, "
            "skills = %s WHERE id = %s RETURNING *",
            (name, emails, bio, skills, g.user["id"]),
        ).fetchone()
        db.commit()
    except psycopg.errors.UniqueViolation as error:
        fail(taken_message(error))
    return jsonify(public_user(user))


def set_password(user_id, password):
    db = get_db()
    user = db.execute(
        "UPDATE users SET password = %s WHERE id = %s RETURNING *",
        (hash_password(password), user_id),
    ).fetchone()
    db.commit()
    return user


@accounts.post("/me/password")
@login_required
def change_password():
    limit("password", 10, 300, g.user["id"])
    data = json_body()
    current = data.get("currentPassword")
    if not isinstance(current, str) or not check_password_hash(g.user["password"], current):
        fail("Your current password is wrong.")
    user = set_password(g.user["id"], password_field(data, "newPassword"))
    # Older tokens stop working, so hand this session a new one.
    return jsonify({"token": make_token(user)})


@accounts.post("/password/forgot")
def forgot_password():
    email = email_field(json_body())
    limit("forgot", 5, 3600)
    user = get_db().execute(
        "SELECT * FROM users WHERE lower(email) = %s", (email,)
    ).fetchone()
    if user:
        token = make_token(user, salt="password-reset")
        link = f"{current_app.config['CLIENT_URL']}/reset-password#token={token}"
        try:
            send_password_reset(user["email"], link)
        except (OSError, smtplib.SMTPException):
            current_app.logger.exception("Could not send a reset email")
    # Same answer either way, so this cannot be used to find accounts.
    return jsonify({"message": "If that account exists, a reset link is on its way."})


@accounts.post("/password/reset")
def reset_password():
    limit("reset", 10, 3600)
    data = json_body()
    token = text(data, "token", "Reset token", 500)
    password = password_field(data)
    user = user_from_token(token, RESET_MAX_AGE, salt="password-reset")
    if not user:
        fail("This reset link is invalid or has expired.")
    set_password(user["id"], password)
    return jsonify({"message": "Password updated."})


@accounts.delete("/me")
@login_required
def delete_account():
    limit("delete-account", 5, 3600, g.user["id"])
    password = json_body().get("password")
    if not isinstance(password, str) or not check_password_hash(g.user["password"], password):
        fail("Your password is wrong.")
    delete_member(g.user["id"])
    get_db().commit()
    return "", 204


@accounts.post("/email/resend")
@login_required
def resend_verification():
    limit("verify", 3, 3600, g.user["id"])
    if not g.user["email_verified"]:
        send_verification_link(g.user)
    return "", 204


@accounts.post("/email/verify")
def verify_email():
    limit("verify-email", 20, 3600)
    token = text(json_body(), "token", "Verification token", 500)
    user = user_from_token(token, 2 * 24 * 60 * 60, salt="verify-email")
    if not user:
        fail("This link is invalid or has expired.")
    db = get_db()
    db.execute("UPDATE users SET email_verified = TRUE WHERE id = %s", (user["id"],))
    db.commit()
    return "", 204


@accounts.post("/me/avatar")
@login_required
def set_avatar():
    limit("photo", 30, 3600, g.user["id"])
    request.max_content_length = MAX_UPLOAD
    upload = request.files.get("photo")
    if not upload:
        fail("Choose a picture to upload.")
    db = get_db()
    db.execute(
        "UPDATE users SET avatar = %s WHERE id = %s",
        (reencode(upload.stream, side=400), g.user["id"]),
    )
    db.commit()
    return "", 204


@accounts.delete("/me/avatar")
@login_required
def remove_avatar():
    db = get_db()
    db.execute("UPDATE users SET avatar = NULL WHERE id = %s", (g.user["id"],))
    db.commit()
    return "", 204


@accounts.get("/users/<int:user_id>/avatar")
def show_avatar(user_id):
    row = get_db().execute(
        "SELECT avatar FROM users WHERE id = %s", (user_id,)
    ).fetchone()
    if not row or row["avatar"] is None:
        fail("No picture.", 404)
    response = make_response(bytes(row["avatar"]))
    response.headers["Content-Type"] = "image/jpeg"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "no-cache"
    return response
