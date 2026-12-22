import re

from flask import abort, jsonify, make_response, request

EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
NAME = re.compile(r"^[a-zA-Z0-9](?:[a-zA-Z0-9 ]{0,16}[a-zA-Z0-9])?$")
PASSWORD = re.compile(r"^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*]).{8,128}$")


def fail(message, status=400):
    abort(make_response(jsonify({"error": message}), status))


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        fail("Send a JSON object.")
    return data


def text(data, key, label, max_length, required=True):
    value = data.get(key, "")
    if not isinstance(value, str):
        fail(f"{label} must be text.")
    value = value.strip()
    if required and not value:
        fail(f"{label} is required.")
    if len(value) > max_length:
        fail(f"{label} must be at most {max_length} characters.")
    if "\x00" in value:
        fail(f"{label} contains an invalid character.")
    return value


def name_field(data):
    value = text(data, "name", "Name", 18)
    if not NAME.match(value):
        fail("Name may use only letters, numbers and spaces.")
    return value


def email_field(data):
    value = text(data, "email", "Email", 254).lower()
    if not EMAIL.match(value):
        fail("Enter a valid email address.")
    return value


def password_field(data, key="password"):
    value = data.get(key)
    if not isinstance(value, str) or not PASSWORD.match(value):
        fail(
            "Password needs at least 8 characters with an uppercase letter, "
            "a lowercase letter, a number and one of !@#$%^&*."
        )
    return value
