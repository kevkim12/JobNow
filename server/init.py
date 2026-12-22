"""Reset the database. This deletes all users, gigs and bookmarks."""

import sqlite3

from schema import init_db


def create_db():
    conn = sqlite3.connect("database.db")
    conn.executescript(
        """
        DROP TABLE IF EXISTS saved_gigs;
        DROP TABLE IF EXISTS gigs;
        DROP TABLE IF EXISTS users;
        """
    )
    conn.close()
    init_db("database.db")


create_db()
