import json
import os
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
# The only fields the client needs, with the most each may hold.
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
}
LINK_FIELDS = ("employer_logo", "job_apply_link")


def clean_job(raw):
    """Keep known text fields, and only web links where a link is expected."""
    job = {}
    for key, max_length in JOB_FIELDS.items():
        value = raw.get(key)
        if not isinstance(value, str) or "\x00" in value or len(value) > max_length:
            value = None
        elif key in LINK_FIELDS and urlsplit(value).scheme not in ("http", "https"):
            value = None
        job[key] = value
    return job


def fetch_jobs(query, api_key):
    url = f"https://{JSEARCH_HOST}/search?" + urlencode(
        {"query": query, "page": 1, "num_pages": 1}
    )
    headers = {"X-RapidAPI-Key": api_key, "X-RapidAPI-Host": JSEARCH_HOST}
    with urlopen(Request(url, headers=headers), timeout=15) as response:
        return json.load(response)["data"]


@jobs.get("/jobs/search")
def search_jobs():
    query = request.args.get("q", "").strip()[:100]
    if not query:
        fail("Enter something to search for.")
    api_key = os.getenv("RAPIDAPI_KEY")
    if not api_key:
        fail("Job search is not set up on this server.", 503)
    limit("job-search", 20, 600)  # protects the API quota
    try:
        results = [clean_job(job) for job in fetch_jobs(query, api_key)]
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        current_app.logger.error("Job search failed: %s", error)
        fail("Job search is unavailable right now. Please try again later.", 502)
    return jsonify([job for job in results if job["job_id"]])


@jobs.get("/saved_jobs")
@login_required
def saved_jobs():
    rows = get_db().execute(
        "SELECT job FROM saved_jobs WHERE user_id = %s ORDER BY created_at DESC",
        (g.user["id"],),
    ).fetchall()
    return jsonify([row["job"] for row in rows])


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
