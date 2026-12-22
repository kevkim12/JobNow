import sqlite3

from werkzeug.security import generate_password_hash

HASH_METHOD = "pbkdf2:sha256"

TABLES = """
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gigs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        subject TEXT NOT NULL,
        location TEXT NOT NULL,
        description TEXT NOT NULL,
        price TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_gigs (
        user_id INTEGER,
        gig_id INTEGER,
        PRIMARY KEY (user_id, gig_id),
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (gig_id) REFERENCES gigs(id)
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_gigs_name ON gigs(name);
    CREATE INDEX IF NOT EXISTS idx_gigs_location ON gigs(location);
    CREATE INDEX IF NOT EXISTS idx_saved_gigs_user ON saved_gigs(user_id);
    CREATE INDEX IF NOT EXISTS idx_saved_gigs_gig ON saved_gigs(gig_id);
"""


def hash_password(password):
    return generate_password_hash(password, method=HASH_METHOD)


def init_db(path):
    """Create any missing tables and hash any passwords still stored as text."""
    conn = sqlite3.connect(path)
    try:
        conn.executescript(TABLES)
        rows = conn.execute(
            "SELECT id, password FROM users WHERE password NOT LIKE ?",
            (HASH_METHOD + ":%",),
        ).fetchall()
        for user_id, password in rows:
            conn.execute(
                "UPDATE users SET password = ? WHERE id = ?",
                (hash_password(password), user_id),
            )
        conn.commit()
    finally:
        conn.close()
