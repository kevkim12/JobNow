import os
from functools import wraps

import psycopg
from dotenv import load_dotenv
from flask import Flask, request, jsonify, g
from flask_cors import CORS
from itsdangerous import BadSignature, URLSafeTimedSerializer
from psycopg.rows import dict_row
from werkzeug.security import check_password_hash, generate_password_hash

from schema import init_db

load_dotenv()

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
app.secret_key = os.getenv("FLASK_SECRET_KEY")
if not app.secret_key:
    # Login tokens are signed with this key, so a guessable default would let
    # anyone forge one.
    raise RuntimeError("FLASK_SECRET_KEY is not set.")

TOKEN_MAX_AGE = 7 * 24 * 60 * 60  # seconds
tokens = URLSafeTimedSerializer(app.secret_key, salt="auth-token")

DATABASE_URL = os.getenv("DATABASE_URL", "")
if not DATABASE_URL.startswith(("postgres://", "postgresql://")):
    raise RuntimeError("DATABASE_URL must be a postgresql:// URL.")

init_db(DATABASE_URL)

def get_db():
    db = getattr(g, "_database", None)
    if db is None:
        db = g._database = psycopg.connect(DATABASE_URL, row_factory=dict_row)
    return db

@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, "_database", None)
    if db is not None:
        db.close()

def login_required(view):
    """Require a valid bearer token and expose its owner as g.user_id."""

    @wraps(view)
    def wrapped(*args, **kwargs):
        scheme, _, token = request.headers.get("Authorization", "").partition(" ")
        if scheme != "Bearer" or not token:
            return jsonify({"error": "Please log in."}), 401
        try:
            user_id = tokens.loads(token, max_age=TOKEN_MAX_AGE)
        except BadSignature:  # also covers expired tokens
            return jsonify({"error": "Please log in again."}), 401
        user = get_db().execute("SELECT id FROM users WHERE id = %s", (user_id,)).fetchone()
        if not user:
            return jsonify({"error": "Please log in again."}), 401
        g.user_id = user["id"]
        return view(*args, **kwargs)

    return wrapped

@app.route("/signup", methods=["POST"])
def signup():
    db = get_db()
    data = request.json
    cursor = db.cursor()
    try:
        cursor.execute("INSERT INTO users (name, email, password) VALUES (%s, %s, %s)",
                    (data["name"], data["email"], generate_password_hash(data["password"], method="pbkdf2:sha256")))
        db.commit()
        return jsonify({"message": "User created successfully"}), 201
    except psycopg.IntegrityError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        return jsonify({"error": "Server error", "details": str(e)}), 500

@app.route("/login", methods=["POST"])
def login():
    db = get_db()
    data = request.json
    cursor = db.cursor()
    cursor.execute("SELECT * FROM users WHERE email = %s", (data["email"],))
    user = cursor.fetchone()
    if user and check_password_hash(user["password"], data["password"]):
        return jsonify({"message": "Login successful", "token": tokens.dumps(user["id"])}), 200
    return jsonify({"error": "Invalid credentials"}), 401

@app.route("/gigs", methods=["POST"])
@login_required
def create_gig():
    db = get_db()
    data = request.json
    cursor = db.cursor()
    cursor.execute("INSERT INTO gigs (name, subject, location, description, price) VALUES (%s, %s, %s, %s, %s)",
                (data["name"], data["subject"], data["location"], data["description"], data["price"]))
    db.commit()
    return jsonify({"message": "Gig created successfully"}), 201

@app.route("/gigs", methods=["GET"])
def get_gigs():
    db = get_db()
    cursor = db.cursor()
    cursor.execute("SELECT * FROM gigs ORDER BY id")
    gigs = cursor.fetchall()
    return jsonify([dict(gig) for gig in gigs]), 200

@app.route("/save_gig", methods=["POST"])
@login_required
def save_gig():
    db = get_db()
    data = request.json
    user_id = g.user_id
    gig_id = data["gigId"]
    cursor = db.cursor()

    cursor.execute("SELECT * FROM saved_gigs WHERE user_id = %s AND gig_id = %s", (user_id, gig_id))
    existing = cursor.fetchone()

    try:
        if existing:
            cursor.execute("DELETE FROM saved_gigs WHERE user_id = %s AND gig_id = %s", (user_id, gig_id))
            db.commit()
            return jsonify({"message": "Bookmark removed"}), 200
        else:
            cursor.execute("INSERT INTO saved_gigs (user_id, gig_id) VALUES (%s, %s)", (user_id, gig_id))
            db.commit()
            return jsonify({"message": "Bookmark added"}), 201
    except psycopg.IntegrityError as e:
        db.rollback()
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        db.rollback()
        return jsonify({"error": "Server error", "details": str(e)}), 500

@app.route("/saved_gigs", methods=["GET"])
@login_required
def check_gig():
    user_id = g.user_id
    gig_id = request.args.get("gig_id")

    if not gig_id:
        return jsonify({"error": "Missing gig_id"}), 400

    db = get_db()
    cursor = db.cursor()
    try:
        cursor.execute("SELECT 1 FROM saved_gigs WHERE user_id = %s AND gig_id = %s", (user_id, gig_id))
        is_saved = cursor.fetchone()
        if is_saved:
            return jsonify({"saved": True}), 200
        else:
            return jsonify({"saved": False}), 200
    except Exception as e:
        return jsonify({"error": "Server error", "details": str(e)}), 500

@app.route("/load_saved", methods=["GET"])
@login_required
def load_saved():
    user_id = g.user_id

    db = get_db()
    cursor = db.cursor()
    try:
        cursor.execute("""
            SELECT gigs.* FROM gigs
            JOIN saved_gigs ON gigs.id = saved_gigs.gig_id
            WHERE saved_gigs.user_id = %s
            ORDER BY gigs.id
        """, (user_id,))
        saved_gigs = cursor.fetchall()
        return jsonify([dict(gig) for gig in saved_gigs]), 200
    except Exception as e:
        return jsonify({"error": "Server error", "details": str(e)}), 500

if __name__ == "__main__":
    app.run(debug=True, host='0.0.0.0', port=int(os.environ.get('PORT', 5000)))