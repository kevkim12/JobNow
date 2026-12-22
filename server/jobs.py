import json
import os
import time
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

from flask import Blueprint, current_app, g, jsonify, request
from psycopg.types.json import Jsonb

from auth import login_required
from db import get_db
from ratelimit import limit
from validation import fail, json_body, text

jobs = Blueprint("jobs", __name__)

JSEARCH_HOST = "jsearch.p.rapidapi.com"
# The only fields the client needs, with the most characters each may hold.
JOB_FIELDS = {
    "job_id": 500,
    "employer_name": 200,
    "employer_logo": 2000,
    "job_apply_link": 2000,
    "job_employment_type": 100,
    "job_title": 300,
    "job_city": 100,
    "job_state": 100,
    "job_country": 100,
    "job_posted_at_datetime_utc": 40,
    "job_salary_period": 20,
}
LINK_FIELDS = ("employer_logo", "job_apply_link")
NUMBER_FIELDS = ("job_min_salary", "job_max_salary")
MAX_DESCRIPTION = 10_000

DATES = ("today", "3days", "week", "month")
JOB_TYPES = ("FULLTIME", "PARTTIME", "CONTRACTOR", "INTERN")
STATUSES = ("saved", "applied", "interviewing", "offer", "rejected")
FILTER_KEYS = ("q", "location", "remote", "type", "posted")

# The API plan has a small monthly quota, so answers are reused for a while.
CACHE_SECONDS = 6 * 60 * 60
CACHE_ENTRIES = 200
FULL_PAGE = 8  # a page this large suggests there is another


def clean_job(raw):
    """Keep known fields of the right type, and only web links as links."""
    job = {}
    for key, max_length in JOB_FIELDS.items():
        value = raw.get(key)
        if not isinstance(value, str) or "\x00" in value or len(value) > max_length:
            value = None
        elif key in LINK_FIELDS and urlsplit(value).scheme not in ("http", "https"):
            value = None
        job[key] = value
    for key in NUMBER_FIELDS:
        value = raw.get(key)
        ok = type(value) in (int, float) and 0 < value < 1e9
        job[key] = value if ok else None
    description = raw.get("job_description")
    job["job_description"] = (
        description.replace("\x00", "")[:MAX_DESCRIPTION]
        if isinstance(description, str)
        else None
    )
    job["job_is_remote"] = raw.get("job_is_remote") is True
    return job


def search_params(args):
    """Validate the client's filters and translate them for JSearch."""
    query = args.get("q", "").strip()[:100]
    if not query:
        fail("Enter something to search for.")
    location = args.get("location", "").strip()[:100]
    params = {"query": f"{query} in {location}" if location else query}
    if args.get("remote") == "true":
        params["work_from_home"] = "true"
    job_type = args.get("type", "")
    if job_type:
        if job_type not in JOB_TYPES:
            fail("Unknown job type.")
        params["employment_types"] = job_type
    posted = args.get("posted", "")
    if posted:
        if posted not in DATES:
            fail("Unknown date filter.")
        params["date_posted"] = posted
    try:
        page = int(args.get("page", 1))
    except ValueError:
        fail("page must be a whole number.")
    params["page"] = min(max(page, 1), 10)
    params["num_pages"] = 1
    return params


def fetch_jobs(params, api_key):
    url = f"https://{JSEARCH_HOST}/search?" + urlencode(params)
    headers = {"X-RapidAPI-Key": api_key, "X-RapidAPI-Host": JSEARCH_HOST}
    with urlopen(Request(url, headers=headers), timeout=20) as response:
        return json.load(response)["data"]


@jobs.get("/jobs/search")
def search_jobs():
    params = search_params(request.args)
    cache = current_app.extensions.setdefault("job_cache", {})
    key = tuple(sorted({**params, "query": params["query"].lower()}.items()))
    cached = cache.get(key)
    if cached and cached[0] > time.monotonic():
        return jsonify(cached[1])

    api_key = os.getenv("RAPIDAPI_KEY")
    if not api_key:
        fail("Job search is not set up on this server.", 503)
    limit("job-search", 20, 600)  # only real requests count
    try:
        raw = fetch_jobs(params, api_key)
        results = [clean_job(job) for job in raw]
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        current_app.logger.error("Job search failed: %s", error)
        fail("Job search is unavailable right now. Please try again later.", 502)
    answer = {
        "jobs": [job for job in results if job["job_id"]],
        "page": params["page"],
        "hasMore": len(raw) >= FULL_PAGE and params["page"] < 10,
    }
    if len(cache) >= CACHE_ENTRIES:
        del cache[next(iter(cache))]  # the oldest entry
    cache[key] = (time.monotonic() + CACHE_SECONDS, answer)
    return jsonify(answer)


@jobs.get("/saved_jobs")
@login_required
def saved_jobs():
    rows = get_db().execute(
        "SELECT job, status, notes FROM saved_jobs WHERE user_id = %s "
        "ORDER BY created_at DESC",
        (g.user["id"],),
    ).fetchall()
    return jsonify(
        [{**row["job"], "status": row["status"], "notes": row["notes"]} for row in rows]
    )


@jobs.put("/saved_jobs")
@login_required
def save_job():
    job = clean_job(json_body())
    if not job["job_id"]:
        fail("That job cannot be saved.")
    db = get_db()
    count = db.execute(
        "SELECT COUNT(*) AS n FROM saved_jobs WHERE user_id = %s", (g.user["id"],)
    ).fetchone()["n"]
    if count >= 200:
        fail("You can save up to 200 jobs. Remove one first.")
    db.execute(
        "INSERT INTO saved_jobs (user_id, job_id, job) VALUES (%s, %s, %s) "
        "ON CONFLICT DO NOTHING",
        (g.user["id"], job["job_id"], Jsonb(job)),
    )
    db.commit()
    return "", 204


@jobs.delete("/saved_jobs")
@login_required
def unsave_job():
    job_id = text(dict(request.args), "job_id", "Job", 500)
    db = get_db()
    db.execute(
        "DELETE FROM saved_jobs WHERE user_id = %s AND job_id = %s",
        (g.user["id"], job_id),
    )
    db.commit()
    return "", 204


@jobs.patch("/saved_jobs")
@login_required
def track_job():
    data = json_body()
    job_id = text(data, "job_id", "Job", 500)
    changes = {}
    if "status" in data:
        if data["status"] not in STATUSES:
            fail("Unknown status.")
        changes["status"] = data["status"]
    if "notes" in data:
        changes["notes"] = text(data, "notes", "Notes", 2000, required=False)
    if not changes:
        fail("Nothing to change.")
    db = get_db()
    updated = db.execute(
        "UPDATE saved_jobs SET status = COALESCE(%(status)s, status), "
        "notes = COALESCE(%(notes)s, notes) "
        "WHERE user_id = %(user)s AND job_id = %(job)s",
        {
            "status": changes.get("status"),
            "notes": changes.get("notes"),
            "user": g.user["id"],
            "job": job_id,
        },
    ).rowcount
    if not updated:
        fail("Save that job first.", 404)
    db.commit()
    return "", 204


@jobs.get("/job_searches")
@login_required
def list_job_searches():
    rows = get_db().execute(
        "SELECT id, name, filters FROM saved_job_searches WHERE user_id = %s "
        "ORDER BY id",
        (g.user["id"],),
    ).fetchall()
    return jsonify(rows)


@jobs.post("/job_searches")
@login_required
def save_job_search():
    data = json_body()
    name = text(data, "name", "Name", 40)
    raw = data.get("filters")
    if not isinstance(raw, dict):
        fail("Send the filters to save.")
    filters = {
        key: text(raw, key, key, 100, required=False)
        for key in FILTER_KEYS
        if key in raw
    }
    filters = {key: value for key, value in filters.items() if value}
    search_params(filters)  # requires a keyword and rejects unknown values

    db = get_db()
    db.execute("SELECT 1 FROM users WHERE id = %s FOR UPDATE", (g.user["id"],))
    count = db.execute(
        "SELECT COUNT(*) AS n FROM saved_job_searches WHERE user_id = %s",
        (g.user["id"],),
    ).fetchone()["n"]
    if count >= 10:
        fail("You can save up to 10 searches. Remove one first.")
    row = db.execute(
        "INSERT INTO saved_job_searches (user_id, name, filters) "
        "VALUES (%s, %s, %s) RETURNING id, name, filters",
        (g.user["id"], name, Jsonb(filters)),
    ).fetchone()
    db.commit()
    return jsonify(row), 201


@jobs.delete("/job_searches/<int:search_id>")
@login_required
def delete_job_search(search_id):
    db = get_db()
    db.execute(
        "DELETE FROM saved_job_searches WHERE id = %s AND user_id = %s",
        (search_id, g.user["id"]),
    )
    db.commit()
    return "", 204
