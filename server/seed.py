"""Add demo data for local development. Safe to run more than once."""

import os
from urllib.parse import urlsplit

import psycopg
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash

from schema import init_db

# The demo password is public, so this account must never reach production.
LOCAL_HOSTS = {None, "localhost", "127.0.0.1", "db"}
DEMO_USER = ("Demo User", "demo@example.test", "Demo-pass1!")

# (name, subject, location, description, price)
GIGS = [
    ("Maria Lopez", "Help moving a sofa", "Brooklyn, NY",
     "Need one more person to carry a sofa down three flights of stairs.", "60"),
    ("James Carter", "Dog walking this week", "Austin, TX",
     "Two 30-minute walks a day, Monday to Friday, for a friendly beagle.", "150"),
    ("Priya Shah", "Algebra tutoring", "San Jose, CA",
     "One-hour session to help a ninth grader prepare for a test.", "40"),
    ("Devon Brooks", "Event setup crew", "Chicago, IL",
     "Set up tables, chairs and lights for a Saturday community dinner.", "90"),
    ("Hannah Kim", "Yard cleanup", "Portland, OR",
     "Rake leaves, trim a few shrubs and bag everything for pickup.", "75"),
    ("Omar Haddad", "Furniture assembly", "Seattle, WA",
     "Assemble a bed frame and two bookshelves. Tools provided.", "55"),
]


def seed(url):
    if urlsplit(url).hostname not in LOCAL_HOSTS:
        raise SystemExit("Refusing to add demo data to a non-local database.")
    init_db(url)
    name, email, password = DEMO_USER
    with psycopg.connect(url) as conn:
        conn.execute(
            "INSERT INTO users (name, email, password) VALUES (%s, %s, %s) "
            "ON CONFLICT DO NOTHING",
            (name, email, generate_password_hash(password, method="pbkdf2:sha256")),
        )
        added = 0
        for gig in GIGS:
            added += conn.execute(
                "INSERT INTO gigs (name, subject, location, description, price) "
                "SELECT %s, %s, %s, %s, %s WHERE NOT EXISTS "
                "(SELECT 1 FROM gigs WHERE name = %s AND subject = %s)",
                (*gig, gig[0], gig[1]),
            ).rowcount
        # Bookmark two gigs so the Saved page has something to show.
        conn.execute(
            "INSERT INTO saved_gigs (user_id, gig_id) "
            "SELECT users.id, gigs.id FROM users, gigs "
            "WHERE users.email = %s AND gigs.subject IN (%s, %s) "
            "ON CONFLICT DO NOTHING",
            (email, GIGS[0][1], GIGS[2][1]),
        )
    print(f"Added {added} gigs. Demo login is in seed.py ({email}).")


if __name__ == "__main__":
    load_dotenv(".env")
    seed(os.environ["DATABASE_URL"])
