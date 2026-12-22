"""Add demo data for local development. Safe to run more than once."""

import os
from urllib.parse import urlsplit

import psycopg
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash

from schema import init_db

# The demo password is public, so these accounts must never reach production.
LOCAL_HOSTS = {None, "localhost", "127.0.0.1", "db"}
DEMO_PASSWORD = "Demo-pass1!"
# The first owns two gigs; the second owns the rest.
DEMO_USERS = [
    ("Demo User", "demo@example.test"),
    ("Demo Neighbor", "neighbor@example.test"),
]

# (subject, location, description, price, category)
GIGS = [
    ("Help moving a sofa", "Brooklyn, NY",
     "Need one more person to carry a sofa down three flights of stairs.", 60, "Moving"),
    ("Dog walking this week", "Austin, TX",
     "Two 30-minute walks a day, Monday to Friday, for a friendly beagle.", 150, "Pet care"),
    ("Algebra tutoring", "San Jose, CA",
     "One-hour session to help a ninth grader prepare for a test.", 40, "Tutoring"),
    ("Event setup crew", "Chicago, IL",
     "Set up tables, chairs and lights for a Saturday community dinner.", 90, "Events"),
    ("Yard cleanup", "Portland, OR",
     "Rake leaves, trim a few shrubs and bag everything for pickup.", 75, "Yard work"),
    ("Furniture assembly", "Seattle, WA",
     "Assemble a bed frame and two bookshelves. Tools provided.", 55, "Handyman"),
]


def _thread(conn, gig_id, replier, lines):
    """Create a conversation once, with alternating (sender, text) lines."""
    created = conn.execute(
        "INSERT INTO conversations (gig_id, user_id) VALUES (%s, %s) "
        "ON CONFLICT DO NOTHING RETURNING id",
        (gig_id, replier),
    ).fetchone()
    if not created:
        return None
    for sender, body in lines:
        conn.execute(
            "INSERT INTO messages (conversation_id, sender_id, body) VALUES (%s, %s, %s)",
            (created[0], sender, body),
        )
    return created[0]


def _gig_id(conn, subject, owner):
    row = conn.execute(
        "SELECT id FROM gigs WHERE subject = %s AND user_id = %s", (subject, owner)
    ).fetchone()
    return row and row[0]


def _seed_threads(conn, demo, neighbor):
    # An open gig with an unread reply for the demo user.
    sofa = _gig_id(conn, GIGS[0][0], demo)
    if sofa:
        conversation = _thread(
            conn, sofa, neighbor, [(neighbor, "I am free on Saturday.")]
        )
        if conversation:
            conn.execute(
                "INSERT INTO notifications (user_id, actor_id, kind, conversation_id) "
                "VALUES (%s, %s, 'interest', %s)",
                (demo, neighbor, conversation),
            )

    # A finished gig the demo user was hired for, reviewed by its poster.
    subject = GIGS[5][0]
    done = _gig_id(conn, subject, neighbor)
    if done:
        conversation = _thread(
            conn,
            done,
            demo,
            [(demo, "I can assemble these on Sunday."), (neighbor, "Perfect, see you then.")],
        )
        if conversation:
            conn.execute(
                "UPDATE gigs SET status = 'filled', hired_user_id = %s, "
                "hire_status = 'accepted' WHERE id = %s",
                (demo, done),
            )
            conn.execute(
                "INSERT INTO reviews (gig_id, gig_subject, reviewer_id, reviewee_id, "
                "rating, comment) VALUES (%s, %s, %s, %s, 5, %s) ON CONFLICT DO NOTHING",
                (done, subject, neighbor, demo, "On time and careful."),
            )


def seed(url):
    if urlsplit(url).hostname not in LOCAL_HOSTS:
        raise SystemExit("Refusing to add demo data to a non-local database.")
    init_db(url)
    with psycopg.connect(url) as conn:
        ids = []
        for name, email in DEMO_USERS:
            conn.execute(
                "INSERT INTO users (name, email, password) VALUES (%s, %s, %s) "
                "ON CONFLICT DO NOTHING",
                (name, email, generate_password_hash(DEMO_PASSWORD, method="pbkdf2:sha256")),
            )
            conn.execute(
                "UPDATE users SET email_verified = TRUE, is_admin = %s WHERE email = %s",
                (email == DEMO_USERS[0][1], email),
            )
            ids.append(
                conn.execute("SELECT id FROM users WHERE email = %s", (email,)).fetchone()[0]
            )
        demo, neighbor = ids
        added = 0
        for index, (subject, location, description, price, category) in enumerate(GIGS):
            owner = demo if index < 2 else neighbor
            # Gigs seeded before ownership existed get an owner and category.
            conn.execute(
                "UPDATE gigs SET user_id = %s, category = %s "
                "WHERE user_id IS NULL AND subject = %s AND description = %s",
                (owner, category, subject, description),
            )
            added += conn.execute(
                "INSERT INTO gigs (user_id, name, subject, location, description, price, category) "
                "SELECT %s, '', %s, %s, %s, %s, %s WHERE NOT EXISTS "
                "(SELECT 1 FROM gigs WHERE subject = %s AND description = %s)",
                (owner, subject, location, description, price, category, subject, description),
            ).rowcount
        # So the Saved, Messages and profile views have something to show.
        conn.execute(
            "INSERT INTO saved_gigs (user_id, gig_id) "
            "SELECT %s, id FROM gigs WHERE subject IN (%s, %s) ON CONFLICT DO NOTHING",
            (demo, GIGS[2][0], GIGS[3][0]),
        )
        conn.execute(
            "INSERT INTO interests (user_id, gig_id, message) "
            "SELECT %s, id, 'I am free on Saturday.' FROM gigs "
            "WHERE subject = %s AND user_id = %s ON CONFLICT DO NOTHING",
            (neighbor, GIGS[0][0], demo),
        )
        _seed_threads(conn, demo, neighbor)
    print(f"Added {added} gigs. Demo logins are in seed.py.")


if __name__ == "__main__":
    load_dotenv(".env")
    seed(os.environ["DATABASE_URL"])
