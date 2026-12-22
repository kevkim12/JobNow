"""Saved searches. A new gig that matches one raises a notification."""

from flask import Blueprint, g, jsonify
from psycopg.types.json import Jsonb

from auth import login_required
from db import get_db
from gigs import build_filters
from validation import fail, json_body, text

searches = Blueprint("searches", __name__)

FILTER_KEYS = ("q", "location", "category", "min_price", "max_price")
MAX_SEARCHES = 10


@searches.get("/searches")
@login_required
def list_searches():
    rows = get_db().execute(
        "SELECT id, name, filters FROM saved_searches WHERE user_id = %s ORDER BY id",
        (g.user["id"],),
    ).fetchall()
    return jsonify(rows)


@searches.post("/searches")
@login_required
def save_search():
    data = json_body()
    name = text(data, "name", "Name", 40)
    raw = data.get("filters")
    if not isinstance(raw, dict):
        fail("Send the filters to save.")
    filters = {
        key: text(raw, key, key, 100, required=False)
        for key in FILTER_KEYS
        if key in raw
    }
    filters = {key: value for key, value in filters.items() if value}
    if not filters:
        fail("Set at least one filter before saving a search.")
    build_filters(filters)  # rejects an unknown category or a bad price

    db = get_db()
    # Locking the member stops parallel requests from passing the limit.
    db.execute("SELECT 1 FROM users WHERE id = %s FOR UPDATE", (g.user["id"],))
    count = db.execute(
        "SELECT COUNT(*) AS n FROM saved_searches WHERE user_id = %s", (g.user["id"],)
    ).fetchone()["n"]
    if count >= MAX_SEARCHES:
        fail(f"You can save up to {MAX_SEARCHES} searches. Remove one first.")
    row = db.execute(
        "INSERT INTO saved_searches (user_id, name, filters) VALUES (%s, %s, %s) "
        "RETURNING id, name, filters",
        (g.user["id"], name, Jsonb(filters)),
    ).fetchone()
    db.commit()
    return jsonify(row), 201


@searches.delete("/searches/<int:search_id>")
@login_required
def delete_search(search_id):
    db = get_db()
    db.execute(
        "DELETE FROM saved_searches WHERE id = %s AND user_id = %s",
        (search_id, g.user["id"]),
    )
    db.commit()
    return "", 204
