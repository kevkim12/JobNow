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
    # 3: messaging, notifications and reviews.
    """
    ALTER TABLE gigs
        ADD COLUMN hired_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;

    -- One thread between a gig's poster and one person who replied to it.
    CREATE TABLE conversations (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        gig_id INTEGER NOT NULL REFERENCES gigs(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (gig_id, user_id)
    );

    CREATE TABLE messages (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        conversation_id INTEGER NOT NULL
            REFERENCES conversations(id) ON DELETE CASCADE,
        sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        body TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        read_at TIMESTAMPTZ
    );

    CREATE TABLE notifications (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        actor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL
            CHECK (kind IN ('interest', 'message', 'hired', 'review')),
        conversation_id INTEGER REFERENCES conversations(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        read_at TIMESTAMPTZ
    );

    -- A review outlives its gig, so deleting a gig cannot erase a bad one.
    CREATE TABLE reviews (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        gig_id INTEGER REFERENCES gigs(id) ON DELETE SET NULL,
        gig_subject TEXT NOT NULL,
        reviewer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reviewee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
        comment TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (gig_id, reviewer_id, reviewee_id)
    );

    CREATE INDEX idx_conversations_user ON conversations(user_id);
    CREATE INDEX idx_messages_conversation ON messages(conversation_id, id);
    CREATE INDEX idx_notifications_user ON notifications(user_id, created_at);
    CREATE INDEX idx_reviews_reviewee ON reviews(reviewee_id);

    -- Replies made before messaging existed become conversations.
    INSERT INTO conversations (gig_id, user_id, created_at)
        SELECT gig_id, user_id, created_at FROM interests;
    INSERT INTO messages (conversation_id, sender_id, body, created_at)
        SELECT c.id, i.user_id, i.message, i.created_at
        FROM interests i
        JOIN conversations c ON c.gig_id = i.gig_id AND c.user_id = i.user_id
        WHERE i.message <> '';
    """,
    # 4: members can turn notification emails off.
    """
    ALTER TABLE users
        ADD COLUMN email_notifications BOOLEAN NOT NULL DEFAULT TRUE;
    """,
    # 5: gig photos, saved searches and alerts for new matches.
    """
    CREATE TABLE gig_photos (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        gig_id INTEGER NOT NULL REFERENCES gigs(id) ON DELETE CASCADE,
        data BYTEA NOT NULL
    );
    CREATE INDEX idx_gig_photos_gig ON gig_photos(gig_id);

    CREATE TABLE saved_searches (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        filters JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_saved_searches_user ON saved_searches(user_id);

    ALTER TABLE notifications
        ADD COLUMN gig_id INTEGER REFERENCES gigs(id) ON DELETE CASCADE,
        DROP CONSTRAINT notifications_kind_check,
        ADD CONSTRAINT notifications_kind_check
            CHECK (kind IN ('interest', 'message', 'hired', 'review', 'match'));
    """,
    # 6: application tracking and saved job searches.
    """
    ALTER TABLE saved_jobs
        ADD COLUMN status TEXT NOT NULL DEFAULT 'saved'
            CHECK (status IN
                ('saved', 'applied', 'interviewing', 'offer', 'rejected')),
        ADD COLUMN notes TEXT NOT NULL DEFAULT '';

    CREATE TABLE saved_job_searches (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        filters JSONB NOT NULL
    );
    CREATE INDEX idx_saved_job_searches_user ON saved_job_searches(user_id);
    """,
    # 7: safety, verification, hire confirmation, dates, offers and profiles.
    """
    ALTER TABLE users
        ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN bio TEXT NOT NULL DEFAULT '',
        ADD COLUMN skills TEXT NOT NULL DEFAULT '',
        ADD COLUMN avatar BYTEA;

    ALTER TABLE gigs
        ADD COLUMN needed_date DATE,
        ADD COLUMN hire_status TEXT CHECK (hire_status IN ('pending', 'accepted'));
    -- People hired before confirmation existed count as confirmed.
    UPDATE gigs SET hire_status = 'accepted' WHERE hired_user_id IS NOT NULL;

    ALTER TABLE interests ADD COLUMN offer NUMERIC(10, 2);

    CREATE TABLE blocks (
        blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (blocker_id, blocked_id)
    );
    CREATE INDEX idx_blocks_blocked ON blocks(blocked_id);

    CREATE TABLE reports (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        gig_id INTEGER REFERENCES gigs(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        resolved_at TIMESTAMPTZ
    );

    ALTER TABLE notifications
        DROP CONSTRAINT notifications_kind_check,
        ADD CONSTRAINT notifications_kind_check CHECK (kind IN
            ('interest', 'message', 'hired', 'accepted', 'declined',
             'review', 'match'));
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
