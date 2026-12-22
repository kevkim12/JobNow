"""Give a member administrator rights: python make_admin.py you@example.com"""

import os
import sys

import psycopg
from dotenv import load_dotenv

load_dotenv(".env")

if len(sys.argv) != 2:
    raise SystemExit(__doc__)
with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    changed = conn.execute(
        "UPDATE users SET is_admin = TRUE WHERE lower(email) = lower(%s)",
        (sys.argv[1],),
    ).rowcount
print("Done." if changed else "No member has that email address.")
