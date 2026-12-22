"""Messages between a poster and the people who reply, notifications, reviews."""

from decimal import Decimal

from flask import Blueprint, after_this_request, current_app, g, jsonify, request

from auth import current_user, login_required
from db import get_db
from mail import RESERVED, send_later
from ratelimit import limit
from safety import is_blocked
from validation import fail, json_body, text

social = Blueprint("social", __name__)


EMAIL_SUBJECTS = {
    "interest": "{actor} is interested in your gig",
    "message": "New message from {actor}",
    "hired": "{actor} chose you for a gig",
    "accepted": "{actor} accepted your gig",
    "declined": "{actor} turned down your gig",
    "review": "{actor} left you a review",
}


def queue_email(user_id, actor_id, kind, conversation_id):
    """Email this notification once the request has succeeded."""
    db = get_db()
    # Withdrawing and replying again must not send a stream of email.
    recent = db.execute(
        "SELECT 1 FROM notifications WHERE user_id = %s AND conversation_id = %s "
        "AND kind = %s AND created_at > now() - INTERVAL '1 hour'",
        (user_id, conversation_id, kind),
    ).fetchone()
    user = db.execute(
        "SELECT email, email_notifications, email_verified FROM users WHERE id = %s",
        (user_id,),
    ).fetchone()
    # Unverified addresses may belong to someone else, so nothing is sent there.
    wanted = user["email_notifications"] and user["email_verified"]
    if recent or not wanted or user["email"].endswith(RESERVED):
        return

    actor = db.execute("SELECT name FROM users WHERE id = %s", (actor_id,)).fetchone()
    base = current_app.config["CLIENT_URL"]
    # Message text stays in the app, so it is not copied into mailboxes.
    email = (
        user["email"],
        EMAIL_SUBJECTS[kind].format(actor=actor["name"]),
        f"Open the conversation:\n{base}/messages/{conversation_id}\n\n"
        f"To stop these emails, change your settings:\n{base}/profile\n",
    )

    if "emails" not in g:
        g.emails = []

        @after_this_request
        def send(response):
            # A failed request was not committed, so there is nothing to tell.
            if response.status_code < 400:
                send_later(g.emails)
            return response

    g.emails.append(email)


def notify(user_id, actor_id, kind, conversation_id):
    """Queue a notification. The caller commits."""
    db = get_db()
    if kind == "message":
        # Several unread messages in one thread make one notification.
        updated = db.execute(
            "UPDATE notifications SET created_at = now() WHERE user_id = %s "
            "AND conversation_id = %s AND kind = 'message' AND read_at IS NULL",
            (user_id, conversation_id),
        ).rowcount
        if updated:
            return
    queue_email(user_id, actor_id, kind, conversation_id)
    db.execute(
        "INSERT INTO notifications (user_id, actor_id, kind, conversation_id) "
        "VALUES (%s, %s, %s, %s)",
        (user_id, actor_id, kind, conversation_id),
    )


def open_conversation(gig_id, user_id):
    db = get_db()
    db.execute(
        "INSERT INTO conversations (gig_id, user_id) VALUES (%s, %s) "
        "ON CONFLICT DO NOTHING",
        (gig_id, user_id),
    )
    return db.execute(
        "SELECT id FROM conversations WHERE gig_id = %s AND user_id = %s",
        (gig_id, user_id),
    ).fetchone()["id"]


def add_message(conversation_id, sender_id, body):
    get_db().execute(
        "INSERT INTO messages (conversation_id, sender_id, body) VALUES (%s, %s, %s)",
        (conversation_id, sender_id, body),
    )


# Every conversation the viewer takes part in, seen from their side.
CONVERSATIONS = """
    SELECT c.id, c.gig_id, g.subject AS gig_subject, g.status AS gig_status,
           g.user_id AS poster_id, c.user_id AS replier_id, g.hired_user_id,
           g.hire_status,
           (SELECT i.offer FROM interests i
             WHERE i.gig_id = c.gig_id AND i.user_id = c.user_id) AS offer,
           EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id = %(viewer)s
             AND b.blocked_id = other.id) AS blocked_by_me,
           other.id AS other_id, other.name AS other_name,
           (SELECT m.body FROM messages m WHERE m.conversation_id = c.id
             ORDER BY m.id DESC LIMIT 1) AS last_message,
           COALESCE((SELECT MAX(m.created_at) FROM messages m
             WHERE m.conversation_id = c.id), c.created_at) AS updated_at,
           (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id
             AND m.sender_id <> %(viewer)s AND m.read_at IS NULL) AS unread
    FROM conversations c
    JOIN gigs g ON g.id = c.gig_id
    JOIN users other ON other.id =
        CASE WHEN c.user_id = %(viewer)s THEN g.user_id ELSE c.user_id END
    WHERE (c.user_id = %(viewer)s OR g.user_id = %(viewer)s)
"""


def stamp(row):
    return {
        key: value.isoformat()
        if hasattr(value, "isoformat")
        else float(value)
        if isinstance(value, Decimal)
        else value
        for key, value in row.items()
    }


def find_conversation(conversation_id):
    row = get_db().execute(
        CONVERSATIONS + " AND c.id = %(id)s",
        {"viewer": g.user["id"], "id": conversation_id},
    ).fetchone()
    if not row:
        # The same answer for "not yours" and "not there".
        fail("Conversation not found.", 404)
    return row


def review_target(conversation):
    """Who the viewer may review from this conversation, if anyone."""
    hired = conversation["hired_user_id"]
    agreed = conversation["hire_status"] == "accepted"
    filled = conversation["gig_status"] == "filled"
    if not (filled and agreed) or hired != conversation["replier_id"]:
        return None
    done = get_db().execute(
        "SELECT 1 FROM reviews WHERE gig_id = %s AND reviewer_id = %s "
        "AND reviewee_id = %s",
        (conversation["gig_id"], g.user["id"], conversation["other_id"]),
    ).fetchone()
    return None if done else conversation["other_id"]


def public_conversation(row):
    conversation = stamp(row)
    for private in ("poster_id", "replier_id", "hired_user_id", "hire_status"):
        del conversation[private]
    return conversation


@social.get("/conversations")
@login_required
def list_conversations():
    rows = get_db().execute(
        CONVERSATIONS + " ORDER BY updated_at DESC, c.id DESC LIMIT 100",
        {"viewer": g.user["id"]},
    ).fetchall()
    return jsonify([public_conversation(row) for row in rows])


@social.get("/conversations/<int:conversation_id>")
@login_required
def show_conversation(conversation_id):
    conversation = find_conversation(conversation_id)
    db = get_db()
    db.execute(
        "UPDATE messages SET read_at = now() WHERE conversation_id = %s "
        "AND sender_id <> %s AND read_at IS NULL",
        (conversation_id, g.user["id"]),
    )
    db.execute(
        "UPDATE notifications SET read_at = now() WHERE user_id = %s "
        "AND conversation_id = %s AND read_at IS NULL",
        (g.user["id"], conversation_id),
    )
    messages, has_more = message_page(conversation_id, None)
    db.commit()
    hired = conversation["hired_user_id"] == conversation["replier_id"]
    return jsonify(
        {
            **public_conversation(conversation),
            "unread": 0,
            "can_review": review_target(conversation) is not None,
            "hire_pending": hired
            and conversation["hire_status"] == "pending"
            and g.user["id"] == conversation["replier_id"],
            "blocked": is_blocked(g.user["id"], conversation["other_id"]),
            "messages": messages,
            "has_more": has_more,
        }
    )


PAGE = 50


def message_page(conversation_id, before):
    """Up to PAGE messages older than `before`, oldest first."""
    rows = get_db().execute(
        "SELECT id, sender_id = %(me)s AS mine, body, created_at FROM messages "
        "WHERE conversation_id = %(id)s "
        "AND (%(before)s::int IS NULL OR id < %(before)s) "
        "ORDER BY id DESC LIMIT %(limit)s",
        {
            "me": g.user["id"],
            "id": conversation_id,
            "before": before,
            "limit": PAGE + 1,
        },
    ).fetchall()
    has_more = len(rows) > PAGE
    return [stamp(row) for row in reversed(rows[:PAGE])], has_more


@social.get("/conversations/<int:conversation_id>/messages")
@login_required
def older_messages(conversation_id):
    find_conversation(conversation_id)
    before = request.args.get("before", "")
    if not before.isdigit() or len(before) > 9:
        fail("Say which message to start before.")
    messages, has_more = message_page(conversation_id, int(before))
    return jsonify({"messages": messages, "has_more": has_more})


@social.post("/conversations/<int:conversation_id>/hire")
@login_required
def answer_hire(conversation_id):
    conversation = find_conversation(conversation_id)
    accept = json_body().get("accept")
    if not isinstance(accept, bool):
        fail("Say whether you accept.")
    db = get_db()
    # The condition makes a second answer, or a withdrawn offer, change nothing.
    changes = (
        "hire_status = 'accepted'"
        if accept
        else "status = 'open', hired_user_id = NULL, hire_status = NULL"
    )
    updated = db.execute(
        f"UPDATE gigs SET {changes} WHERE id = %s AND status = 'filled' "
        "AND hired_user_id = %s AND hire_status = 'pending'",
        (conversation["gig_id"], g.user["id"]),
    ).rowcount
    if not updated:
        fail("There is no offer waiting for your answer.", 409)
    kind = "accepted" if accept else "declined"
    notify(conversation["poster_id"], g.user["id"], kind, conversation_id)
    db.commit()
    return "", 204


@social.get("/activity")
@login_required
def activity():
    """Every gig the member has replied to, and where each one stands."""
    rows = get_db().execute(
        "SELECT c.id AS conversation_id, g.id AS gig_id, g.subject, g.location, "
        "g.price, i.offer, g.needed_date, "
        "CASE "
        " WHEN g.hired_user_id = c.user_id AND g.hire_status = 'pending' "
        "  THEN 'offered' "
        " WHEN g.hired_user_id = c.user_id AND g.hire_status = 'accepted' "
        "  THEN CASE WHEN g.needed_date < CURRENT_DATE OR EXISTS ("
        "   SELECT 1 FROM reviews r WHERE r.gig_id = g.id "
        "   AND c.user_id IN (r.reviewer_id, r.reviewee_id)) "
        "   THEN 'completed' ELSE 'hired' END "
        " WHEN g.status = 'filled' THEN 'closed' "
        " ELSE 'waiting' END AS stage "
        "FROM conversations c JOIN gigs g ON g.id = c.gig_id "
        "LEFT JOIN interests i ON i.gig_id = c.gig_id AND i.user_id = c.user_id "
        "WHERE c.user_id = %s ORDER BY c.created_at DESC LIMIT 100",
        (g.user["id"],),
    ).fetchall()
    return jsonify([stamp(row) for row in rows])


@social.post("/conversations/<int:conversation_id>/messages")
@login_required
def send_message(conversation_id):
    conversation = find_conversation(conversation_id)
    if is_blocked(g.user["id"], conversation["other_id"]):
        fail("You cannot message this member.", 403)
    body = text(json_body(), "body", "Message", 1000)
    limit("message", 30, 60, g.user["id"])
    add_message(conversation_id, g.user["id"], body)
    notify(conversation["other_id"], g.user["id"], "message", conversation_id)
    get_db().commit()
    return "", 201


@social.post("/conversations/<int:conversation_id>/review")
@login_required
def review(conversation_id):
    conversation = find_conversation(conversation_id)
    data = json_body()
    rating = data.get("rating")
    if type(rating) is not int or not 1 <= rating <= 5:
        fail("Choose a rating from 1 to 5.")
    comment = text(data, "comment", "Comment", 500, required=False)
    reviewee = review_target(conversation)
    if reviewee is None:
        fail("You cannot review this gig.", 403)
    db = get_db()
    db.execute(
        "INSERT INTO reviews (gig_id, gig_subject, reviewer_id, reviewee_id, "
        "rating, comment) VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT DO NOTHING",
        (
            conversation["gig_id"],
            conversation["gig_subject"],
            g.user["id"],
            reviewee,
            rating,
            comment,
        ),
    )
    notify(reviewee, g.user["id"], "review", conversation_id)
    db.commit()
    return "", 201


@social.get("/notifications")
@login_required
def list_notifications():
    db = get_db()
    rows = db.execute(
        "SELECT n.id, n.kind, n.conversation_id, n.created_at, "
        "n.read_at IS NOT NULL AS read, a.name AS actor_name, "
        "g.id AS gig_id, g.subject AS gig_subject FROM notifications n "
        "JOIN users a ON a.id = n.actor_id "
        "LEFT JOIN conversations c ON c.id = n.conversation_id "
        "LEFT JOIN gigs g ON g.id = COALESCE(c.gig_id, n.gig_id) "
        "WHERE n.user_id = %s ORDER BY n.created_at DESC, n.id DESC LIMIT 20",
        (g.user["id"],),
    ).fetchall()
    counts = db.execute(
        "SELECT "
        "(SELECT COUNT(*) FROM notifications WHERE user_id = %(me)s "
        " AND read_at IS NULL) AS unread, "
        "(SELECT COUNT(*) FROM messages m "
        " JOIN conversations c ON c.id = m.conversation_id "
        " JOIN gigs g ON g.id = c.gig_id "
        " WHERE (c.user_id = %(me)s OR g.user_id = %(me)s) "
        " AND m.sender_id <> %(me)s AND m.read_at IS NULL) AS unread_messages",
        {"me": g.user["id"]},
    ).fetchone()
    return jsonify({"items": [stamp(row) for row in rows], **counts})


@social.post("/notifications/read")
@login_required
def read_notifications():
    db = get_db()
    db.execute(
        "UPDATE notifications SET read_at = now() "
        "WHERE user_id = %s AND read_at IS NULL",
        (g.user["id"],),
    )
    db.commit()
    return "", 204


@social.get("/users/<int:user_id>")
def public_profile(user_id):
    """What anyone may see about a member. Never includes the email address."""
    viewer = current_user()
    db = get_db()
    user = db.execute(
        "SELECT id, name, bio, skills, avatar IS NOT NULL AS has_avatar "
        "FROM users WHERE id = %s",
        (user_id,),
    ).fetchone()
    if not user:
        fail("That member does not exist.", 404)
    summary = db.execute(
        "SELECT ROUND(AVG(rating), 1) AS rating, COUNT(*) AS review_count "
        "FROM reviews WHERE reviewee_id = %s",
        (user_id,),
    ).fetchone()
    completed = db.execute(
        "SELECT COUNT(*) AS n FROM gigs "
        "WHERE hired_user_id = %s AND hire_status = 'accepted'",
        (user_id,),
    ).fetchone()["n"]
    reviews = db.execute(
        "SELECT r.id, r.rating, r.comment, r.gig_subject, r.created_at, "
        "u.name AS reviewer_name FROM reviews r JOIN users u ON u.id = r.reviewer_id "
        "WHERE r.reviewee_id = %s ORDER BY r.created_at DESC LIMIT 50",
        (user_id,),
    ).fetchall()
    rating = summary["rating"]
    blocked_by_me = bool(viewer) and bool(
        db.execute(
            "SELECT 1 FROM blocks WHERE blocker_id = %s AND blocked_id = %s",
            (viewer["id"], user_id),
        ).fetchone()
    )
    return jsonify(
        {
            **user,
            "rating": None if rating is None else float(rating),
            "review_count": summary["review_count"],
            "completed": completed,
            "blocked_by_me": blocked_by_me,
            "reviews": [stamp(row) for row in reviews],
        }
    )
