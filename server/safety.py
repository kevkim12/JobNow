"""Blocking, reporting and the administrator's tools."""

from functools import wraps

from flask import Blueprint, g, jsonify

from auth import login_required
from db import get_db
from ratelimit import limit
from validation import fail, json_body, text

safety = Blueprint("safety", __name__)


def blocked_sql(first, second):
    """SQL that is true when either of two members has blocked the other."""
    return (
        "EXISTS (SELECT 1 FROM blocks b WHERE "
        f"(b.blocker_id = {first} AND b.blocked_id = {second}) OR "
        f"(b.blocker_id = {second} AND b.blocked_id = {first}))"
    )


def is_blocked(first, second):
    return get_db().execute(
        f"SELECT {blocked_sql('%(a)s', '%(b)s')} AS blocked", {"a": first, "b": second}
    ).fetchone()["blocked"]


def require_member(user_id):
    if not get_db().execute("SELECT 1 FROM users WHERE id = %s", (user_id,)).fetchone():
        fail("That member does not exist.", 404)


def delete_member(user_id):
    """Remove a member and what they posted. The caller commits."""
    db = get_db()
    # A gig waiting on this person goes back on the board.
    db.execute(
        "UPDATE gigs SET status = 'open', hired_user_id = NULL, hire_status = NULL "
        "WHERE hired_user_id = %s AND hire_status = 'pending'",
        (user_id,),
    )
    db.execute("DELETE FROM gigs WHERE user_id = %s", (user_id,))
    db.execute("DELETE FROM users WHERE id = %s", (user_id,))


@safety.route("/users/<int:user_id>/block", methods=["PUT"])
@login_required
def block(user_id):
    if user_id == g.user["id"]:
        fail("You cannot block yourself.")
    require_member(user_id)
    db = get_db()
    db.execute(
        "INSERT INTO blocks (blocker_id, blocked_id) VALUES (%s, %s) "
        "ON CONFLICT DO NOTHING",
        (g.user["id"], user_id),
    )
    db.commit()
    return "", 204


@safety.route("/users/<int:user_id>/block", methods=["DELETE"])
@login_required
def unblock(user_id):
    db = get_db()
    db.execute(
        "DELETE FROM blocks WHERE blocker_id = %s AND blocked_id = %s",
        (g.user["id"], user_id),
    )
    db.commit()
    return "", 204


@safety.get("/blocks")
@login_required
def list_blocks():
    rows = get_db().execute(
        "SELECT u.id, u.name FROM blocks b JOIN users u ON u.id = b.blocked_id "
        "WHERE b.blocker_id = %s ORDER BY u.name",
        (g.user["id"],),
    ).fetchall()
    return jsonify(rows)


@safety.post("/reports")
@login_required
def report():
    limit("report", 10, 3600, g.user["id"])
    data = json_body()
    kind, target = data.get("kind"), data.get("id")
    if kind not in ("gig", "user") or type(target) is not int or not 0 < target < 2**31:
        fail("Say what you are reporting.")
    reason = text(data, "reason", "Reason", 500)
    db = get_db()
    table = "gigs" if kind == "gig" else "users"
    if not db.execute(f"SELECT 1 FROM {table} WHERE id = %s", (target,)).fetchone():
        fail("That no longer exists.", 404)
    db.execute(
        f"INSERT INTO reports (reporter_id, {kind}_id, reason) VALUES (%s, %s, %s)",
        (g.user["id"], target, reason),
    )
    db.commit()
    return "", 201


def admin_required(view):
    @wraps(view)
    @login_required
    def wrapped(*args, **kwargs):
        if not g.user["is_admin"]:
            fail("Administrators only.", 403)
        return view(*args, **kwargs)

    return wrapped


@safety.get("/admin/reports")
@admin_required
def list_reports():
    rows = get_db().execute(
        "SELECT r.id, r.reason, r.created_at, r.gig_id, g.subject AS gig_subject, "
        "g.description AS gig_description, "
        "COALESCE(r.user_id, g.user_id) AS user_id, u.name AS user_name, "
        "a.name AS reporter_name "
        "FROM reports r "
        "LEFT JOIN gigs g ON g.id = r.gig_id "
        "LEFT JOIN users u ON u.id = COALESCE(r.user_id, g.user_id) "
        "LEFT JOIN users a ON a.id = r.reporter_id "
        "WHERE r.resolved_at IS NULL ORDER BY r.created_at LIMIT 100"
    ).fetchall()
    return jsonify(
        [{**row, "created_at": row["created_at"].isoformat()} for row in rows]
    )


@safety.post("/admin/reports/<int:report_id>/resolve")
@admin_required
def resolve_report(report_id):
    db = get_db()
    db.execute("UPDATE reports SET resolved_at = now() WHERE id = %s", (report_id,))
    db.commit()
    return "", 204


@safety.delete("/admin/gigs/<int:gig_id>")
@admin_required
def remove_gig(gig_id):
    db = get_db()
    db.execute("DELETE FROM gigs WHERE id = %s", (gig_id,))
    db.commit()
    return "", 204


@safety.delete("/admin/users/<int:user_id>")
@admin_required
def remove_member(user_id):
    if user_id == g.user["id"]:
        fail("Delete your own account from your profile.")
    require_member(user_id)
    delete_member(user_id)
    get_db().commit()
    return "", 204
