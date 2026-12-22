"""Database migrations. Add new ones to the end; never edit an applied one."""

import psycopg

CATEGORIES = (
    "Moving",
    "Cleaning",
    "Yard work",
    "Pet care",
    "Tutoring",
    "Events",
    "Handyman",
    "Delivery",
    "Other",
)

MIGRATIONS = [
    # 1: the original tables. IF NOT EXISTS adopts databases made before
    # migrations were tracked.
    """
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
    """,
    # 2: ownership, categories, status, interest and saved jobs.
    """
    ALTER TABLE gigs
        ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        ADD COLUMN category TEXT NOT NULL DEFAULT 'Other',
        ADD COLUMN status TEXT NOT NULL DEFAULT 'open'
            CHECK (status IN ('open', 'filled')),
        ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now();

    -- Prices that were not numbers become "open rate".
    ALTER TABLE gigs ALTER COLUMN price DROP NOT NULL;
    ALTER TABLE gigs ALTER COLUMN price TYPE NUMERIC(10, 2) USING
        CASE WHEN price ~ '^[0-9]{1,7}([.][0-9]+)?$' THEN price::NUMERIC END;

    ALTER TABLE saved_gigs
        DROP CONSTRAINT saved_gigs_user_id_fkey,
        DROP CONSTRAINT saved_gigs_gig_id_fkey,
        ADD FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        ADD FOREIGN KEY (gig_id) REFERENCES gigs(id) ON DELETE CASCADE;

    CREATE TABLE interests (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        gig_id INTEGER NOT NULL REFERENCES gigs(id) ON DELETE CASCADE,
        message TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, gig_id)
    );

    CREATE TABLE saved_jobs (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        job_id TEXT NOT NULL,
        job JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, job_id)
    );

    CREATE INDEX idx_gigs_owner ON gigs(user_id);
    CREATE INDEX idx_interests_gig ON interests(gig_id);
    """,
]


def init_db(url):
    """Apply any migrations the database has not had yet."""
    with psycopg.connect(url) as conn:
        # Stops server processes that start together from racing each other.
        conn.execute("SELECT pg_advisory_xact_lock(hashtext('jobnow-schema'))")
        conn.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)"
        )
        applied = conn.execute(
            "SELECT COALESCE(MAX(version), 0) FROM schema_migrations"
        ).fetchone()[0]
        for version, sql in enumerate(MIGRATIONS[applied:], start=applied + 1):
            conn.execute(sql)
            conn.execute("INSERT INTO schema_migrations VALUES (%s)", (version,))
