import os

from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

from accounts import accounts
from db import close_db
from gigs import gigs
from jobs import jobs
from photos import photos
from safety import safety
from searches import searches
from schema import init_db
from social import social

load_dotenv()


def create_app():
    app = Flask(__name__)
    CORS(app, resources={r"/*": {"origins": "*"}})

    app.secret_key = os.getenv("FLASK_SECRET_KEY")
    if not app.secret_key:
        # Login tokens are signed with this key, so a guessable default would
        # let anyone forge one.
        raise RuntimeError("FLASK_SECRET_KEY is not set.")

    database_url = os.getenv("DATABASE_URL", "")
    if not database_url.startswith(("postgres://", "postgresql://")):
        raise RuntimeError("DATABASE_URL must be a postgresql:// URL.")

    app.config.update(
        DATABASE_URL=database_url,
        TOKEN_MAX_AGE=7 * 24 * 60 * 60,  # seconds
        CLIENT_URL=os.getenv("CLIENT_URL", "http://localhost:5173").rstrip("/"),
        # Reset links are secrets, so they are only logged when asked for.
        MAIL_TO_LOG=os.getenv("MAIL_TO_LOG") == "1",
        MAX_CONTENT_LENGTH=64 * 1024,
    )
    if os.getenv("TRUST_PROXY") == "1":
        # Behind one reverse proxy, the client address is in X-Forwarded-For.
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1)

    init_db(database_url)
    app.teardown_appcontext(close_db)
    for blueprint in (accounts, gigs, jobs, photos, safety, searches, social):
        app.register_blueprint(blueprint)
    return app


app = create_app()

if __name__ == "__main__":
    # The debugger can run code, so it is opt-in and the default is local only.
    app.run(
        debug=os.getenv("FLASK_DEBUG") == "1",
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "5000")),
    )
