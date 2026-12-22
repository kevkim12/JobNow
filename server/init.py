"""Reset the database. This deletes all users, gigs and bookmarks."""

import os

import psycopg
from dotenv import load_dotenv

from schema import init_db

load_dotenv()


def create_db():
    url = os.environ["DATABASE_URL"]
    with psycopg.connect(url) as conn:
        conn.execute("DROP TABLE IF EXISTS schema_migrations, reports, blocks, saved_job_searches, saved_searches, gig_photos, reviews, notifications, messages, conversations, saved_jobs, interests, saved_gigs, gigs, users")
    init_db(url)


create_db()
