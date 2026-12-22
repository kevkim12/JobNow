import psycopg

TABLES = """
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gigs (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name TEXT NOT NULL,
        subject TEXT NOT NULL,
        location TEXT NOT NULL,
        description TEXT NOT NULL,
        price TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_gigs (
        user_id INTEGER NOT NULL REFERENCES users(id),
        gig_id INTEGER NOT NULL REFERENCES gigs(id),
        PRIMARY KEY (user_id, gig_id)
    );

    CREATE INDEX IF NOT EXISTS idx_saved_gigs_gig ON saved_gigs(gig_id);
"""


def init_db(url):
    """Create any missing tables."""
    with psycopg.connect(url) as conn:
        # Stops server processes that start together from racing each other.
        conn.execute("SELECT pg_advisory_xact_lock(hashtext('jobnow-schema'))")
        conn.execute(TABLES)
