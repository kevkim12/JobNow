from datetime import date, timedelta
from decimal import Decimal, InvalidOperation

from flask import Blueprint, g, jsonify, request

from auth import current_user, login_required
from db import get_db
from ratelimit import limit
from safety import blocked_sql, is_blocked
from schema import CATEGORIES
from social import notify, open_conversation, add_message
from validation import fail, json_body, text

gigs = Blueprint("gigs", __name__)

SORTS = {
    "newest": "g.created_at DESC, g.id DESC",
    "price_asc": "g.price ASC NULLS LAST, g.id DESC",
    "price_desc": "g.price DESC NULLS LAST, g.id DESC",
}
MAX_PRICE = Decimal("1000000")

SELECT = """
    SELECT g.id, COALESCE(u.name, g.name) AS name, g.subject, g.location,
           g.description, g.price, g.category, g.status, g.created_at,
           g.needed_date, g.hire_status,
           g.user_id IS NOT DISTINCT FROM %(viewer)s
               AND %(viewer)s IS NOT NULL AS owned,
           EXISTS (SELECT 1 FROM saved_gigs s
                   WHERE s.gig_id = g.id AND s.user_id = %(viewer)s) AS saved,
           EXISTS (SELECT 1 FROM interests i
                   WHERE i.gig_id = g.id AND i.user_id = %(viewer)s) AS interested,
           (SELECT COUNT(*) FROM interests i WHERE i.gig_id = g.id) AS interest_count,
           g.user_id AS poster_id, g.hired_user_id,
           (SELECT ROUND(AVG(r.rating), 1) FROM reviews r
             WHERE r.reviewee_id = g.user_id) AS poster_rating,
           (SELECT COUNT(*) FROM reviews r
             WHERE r.reviewee_id = g.user_id) AS poster_reviews,
           (SELECT c.id FROM conversations c
             WHERE c.gig_id = g.id AND c.user_id = %(viewer)s) AS conversation_id,
           ARRAY(SELECT p.id FROM gig_photos p
                  WHERE p.gig_id = g.id ORDER BY p.id) AS photos
    FROM gigs g LEFT JOIN users u ON u.id = g.user_id
"""


def is_past(day):
    # A day of grace covers members whose clock is behind the server's.
    return bool(day) and day < date.today() - timedelta(days=1)


def serialize(row):
    gig = dict(row)
    gig["price"] = None if gig["price"] is None else float(gig["price"])
    gig["created_at"] = gig["created_at"].isoformat()
    gig["expired"] = is_past(gig["needed_date"])
    if gig["needed_date"]:
        gig["needed_date"] = gig["needed_date"].isoformat()
    if gig["poster_rating"] is not None:
        gig["poster_rating"] = float(gig["poster_rating"])
    if not gig["owned"]:
        # Only the poster sees how many replied and who was hired.
        del gig["interest_count"], gig["hired_user_id"], gig["hire_status"]
    return gig


def find_gig(gig_id, viewer_id):
    row = get_db().execute(
        SELECT + " WHERE g.id = %(id)s", {"viewer": viewer_id, "id": gig_id}
    ).fetchone()
    if not row:
        fail("That gig no longer exists.", 404)
    return serialize(row)


def require_owner(gig_id):
    gig = find_gig(gig_id, g.user["id"])
    if not gig["owned"]:
        fail("Only the person who posted this gig can do that.", 403)
    return gig


def price_value(value, label):
    if value is None or value == "":
        return None
    try:
        price = Decimal(str(value))
    except InvalidOperation:
        fail(f"{label} must be a number.")
    if isinstance(value, bool) or not price.is_finite() or not 0 <= price <= MAX_PRICE:
        fail(f"{label} must be between 0 and {MAX_PRICE}.")
    return price


def date_value(value, current):
    """The day a gig is needed, or None. A new date may not be in the past."""
    if value is None or value == "":
        return None
    try:
        day = date.fromisoformat(value)
    except (TypeError, ValueError):
        fail("Date needed must look like 2026-01-31.")
    if value != current and is_past(day):
        fail("Date needed cannot be in the past.")
    return day


def gig_fields(data, current_date=None):
    category = data.get("category", "Other")
    if category not in CATEGORIES:
        fail("Choose a category from the list.")
    price = price_value(data.get("price"), "Price")
    if price is None:
        fail("Price is required.")
    return {
        "subject": text(data, "subject", "Title", 100),
        "location": text(data, "location", "Location", 100),
        "description": text(data, "description", "Description", 2000),
        "price": price,
        "category": category,
        "needed_date": date_value(data.get("needed_date"), current_date),
    }


def alert_saved_searches(gig_id, poster_id):
    """Tell members whose saved search matches a new gig. The caller commits."""
    db = get_db()
    searches = db.execute(
        "SELECT user_id, filters FROM saved_searches WHERE user_id <> %(poster)s "
        "AND NOT " + blocked_sql("user_id", "%(poster)s"),
        {"poster": poster_id},
    ).fetchall()
    told = set()
    for search in searches:
        if search["user_id"] in told:
            continue
        where, params = build_filters(search["filters"])
        matches = db.execute(
            "SELECT 1 FROM gigs g LEFT JOIN users u ON u.id = g.user_id WHERE "
            + " AND ".join(["g.id = %(id)s", *where]),
            {**params, "id": gig_id},
        ).fetchone()
        if matches:
            told.add(search["user_id"])
            db.execute(
                "INSERT INTO notifications (user_id, actor_id, kind, gig_id) "
                "VALUES (%s, %s, 'match', %s)",
                (search["user_id"], poster_id, gig_id),
            )


def positive_int(name, default, maximum):
    try:
        return min(max(int(request.args.get(name, default)), 1), maximum)
    except ValueError:
        fail(f"{name} must be a whole number.")


def like(value):
    """A substring pattern that treats % and _ in user input literally."""
    escaped = value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def build_filters(args):
    """SQL conditions for the search filters in args. Used by saved searches too."""
    where, params = [], {}
    query = args.get("q", "").strip()[:100].replace("\x00", "")
    if query:
        params["q"] = like(query)
        where.append(
            "(g.subject ILIKE %(q)s OR g.description ILIKE %(q)s "
            "OR g.location ILIKE %(q)s OR COALESCE(u.name, g.name) ILIKE %(q)s)"
        )
    location = args.get("location", "").strip()[:100].replace("\x00", "")
    if location:
        params["location"] = like(location)
        where.append("g.location ILIKE %(location)s")
    category = args.get("category", "")
    if category:
        if category not in CATEGORIES:
            fail("Unknown category.")
        params["category"] = category
        where.append("g.category = %(category)s")
    for name, operator in (("min_price", ">="), ("max_price", "<=")):
        value = price_value(args.get(name), name)
        if value is not None:
            params[name] = value
            where.append(f"g.price {operator} %({name})s")
    return where, params


@gigs.get("/gigs/<int:gig_id>")
def show_gig(gig_id):
    user = current_user()
    return jsonify(find_gig(gig_id, user["id"] if user else None))


@gigs.get("/gigs")
def list_gigs():
    user = current_user()
    args = request.args
    view = args.get("view", "all")
    if view not in ("all", "saved", "mine"):
        fail("Unknown view.")
    if view != "all" and not user:
        fail("Please log in.", 401)

    params = {"viewer": user["id"] if user else None}
    where = []
    if view == "saved":
        where.append(
            "EXISTS (SELECT 1 FROM saved_gigs s "
            "WHERE s.gig_id = g.id AND s.user_id = %(viewer)s)"
        )
    elif view == "mine":
        where.append("g.user_id = %(viewer)s")
    else:
        where.append("g.status = 'open'")
        where.append(
            "(g.needed_date IS NULL OR g.needed_date >= CURRENT_DATE - 1)"
        )
    if view != "mine":
        where.append("NOT " + blocked_sql("%(viewer)s", "g.user_id"))

    conditions, filter_params = build_filters(args)
    where += conditions
    params.update(filter_params)

    order = SORTS.get(args.get("sort", "newest"))
    if not order:
        fail("Unknown sort order.")
    page = positive_int("page", 1, 100_000)
    page_size = positive_int("page_size", 10, 50)
    condition = " WHERE " + " AND ".join(where) if where else ""

    db = get_db()
    total = db.execute(
        "SELECT COUNT(*) AS total FROM gigs g LEFT JOIN users u ON u.id = g.user_id"
        + condition,
        params,
    ).fetchone()["total"]
    rows = db.execute(
        f"{SELECT}{condition} ORDER BY {order} LIMIT %(limit)s OFFSET %(offset)s",
        {**params, "limit": page_size, "offset": (page - 1) * page_size},
    ).fetchall()
    return jsonify(
        {
            "items": [serialize(row) for row in rows],
            "total": total,
            "page": page,
            "pageSize": page_size,
        }
    )


@gigs.post("/gigs")
@login_required
def create_gig():
    limit("create-gig", 30, 3600, g.user["id"])
    fields = gig_fields(json_body())
    db = get_db()
    gig_id = db.execute(
        "INSERT INTO gigs (user_id, name, subject, location, description, price, "
        "category, needed_date) "
        "VALUES (%(user_id)s, %(name)s, %(subject)s, %(location)s, %(description)s, "
        "%(price)s, %(category)s, %(needed_date)s) RETURNING id",
        {**fields, "user_id": g.user["id"], "name": g.user["name"]},
    ).fetchone()["id"]
    alert_saved_searches(gig_id, g.user["id"])
    db.commit()
    return jsonify(find_gig(gig_id, g.user["id"])), 201


@gigs.patch("/gigs/<int:gig_id>")
@login_required
def update_gig(gig_id):
    gig = require_owner(gig_id)
    data = json_body()
    fields = gig_fields({**gig, **data}, gig["needed_date"])
    status = data.get("status", gig["status"])
    if status not in ("open", "filled"):
        fail("Status must be open or filled.")
    db = get_db()
    hired = gig["hired_user_id"] if status == "filled" else None
    hire_status = gig["hire_status"] if status == "filled" else None
    if status == "filled" and data.get("hired_user_id") is not None:
        hired = data["hired_user_id"]
        conversation = None
        if type(hired) is int and 0 < hired < 2**31:
            conversation = db.execute(
                "SELECT id FROM conversations WHERE gig_id = %s AND user_id = %s",
                (gig_id, hired),
            ).fetchone()
        if not conversation:
            fail("You can only hire someone who replied to this gig.")
        if is_blocked(g.user["id"], hired):
            fail("You cannot hire someone you have blocked, or who blocked you.")
        if hired != gig["hired_user_id"]:
            hire_status = "pending"  # until they confirm
            notify(hired, g.user["id"], "hired", conversation["id"])
    db.execute(
        "UPDATE gigs SET hired_user_id = %s, hire_status = %s WHERE id = %s",
        (hired, hire_status, gig_id),
    )
    db.execute(
        "UPDATE gigs SET subject = %(subject)s, location = %(location)s, "
        "description = %(description)s, price = %(price)s, category = %(category)s, "
        "needed_date = %(needed_date)s, status = %(status)s WHERE id = %(id)s",
        {**fields, "status": status, "id": gig_id},
    )
    db.commit()
    return jsonify(find_gig(gig_id, g.user["id"]))


@gigs.delete("/gigs/<int:gig_id>")
@login_required
def delete_gig(gig_id):
    require_owner(gig_id)
    db = get_db()
    db.execute("DELETE FROM gigs WHERE id = %s", (gig_id,))
    db.commit()
    return "", 204


@gigs.route("/gigs/<int:gig_id>/saved", methods=["PUT", "DELETE"])
@login_required
def set_saved(gig_id):
    find_gig(gig_id, g.user["id"])
    db = get_db()
    if request.method == "PUT":
        db.execute(
            "INSERT INTO saved_gigs (user_id, gig_id) VALUES (%s, %s) "
            "ON CONFLICT DO NOTHING",
            (g.user["id"], gig_id),
        )
    else:
        db.execute(
            "DELETE FROM saved_gigs WHERE user_id = %s AND gig_id = %s",
            (g.user["id"], gig_id),
        )
    db.commit()
    return "", 204


@gigs.route("/gigs/<int:gig_id>/interest", methods=["PUT", "DELETE"])
@login_required
def set_interest(gig_id):
    gig = find_gig(gig_id, g.user["id"])
    db = get_db()
    if request.method == "DELETE":
        db.execute(
            "DELETE FROM interests WHERE user_id = %s AND gig_id = %s",
            (g.user["id"], gig_id),
        )
    else:
        if gig["owned"]:
            fail("This is your own gig.")
        if gig["poster_id"] is None:
            fail("This gig has no poster to contact.")
        if gig["status"] != "open" or gig["expired"]:
            fail("This gig is no longer open.")
        if is_blocked(g.user["id"], gig["poster_id"]):
            fail("You cannot contact this member.", 403)
        limit("interest", 30, 3600, g.user["id"])
        message = text(json_body(), "message", "Message", 500, required=False)
        offer = price_value(json_body().get("offer"), "Your price")
        conversation_id = open_conversation(gig_id, g.user["id"])
        if not gig["interested"]:
            notify(gig["poster_id"], g.user["id"], "interest", conversation_id)
            if message:
                add_message(conversation_id, g.user["id"], message)
        db.execute(
            "INSERT INTO interests (user_id, gig_id, message, offer) "
            "VALUES (%s, %s, %s, %s) ON CONFLICT (user_id, gig_id) "
            "DO UPDATE SET message = EXCLUDED.message, offer = EXCLUDED.offer",
            (g.user["id"], gig_id, message, offer),
        )
    db.commit()
    return "", 204


@gigs.get("/gigs/<int:gig_id>/interests")
@login_required
def list_interests(gig_id):
    require_owner(gig_id)
    rows = get_db().execute(
        "SELECT u.id AS user_id, u.name, u.email, i.message, i.offer, i.created_at, "
        "c.id AS conversation_id FROM interests i "
        "JOIN users u ON u.id = i.user_id "
        "LEFT JOIN conversations c ON c.gig_id = i.gig_id AND c.user_id = i.user_id "
        "WHERE i.gig_id = %s ORDER BY i.created_at",
        (gig_id,),
    ).fetchall()
    return jsonify(
        [
            {
                **row,
                "offer": None if row["offer"] is None else float(row["offer"]),
                "created_at": row["created_at"].isoformat(),
            }
            for row in rows
        ]
    )
