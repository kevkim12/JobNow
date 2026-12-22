"""A small in-memory rate limiter.

Counts are kept per server process and reset on restart, which suits a single
instance. Use a shared store such as Redis if the app is scaled out.
"""

import time

from flask import current_app, request

from validation import fail


def limit(bucket, attempts, seconds, key=""):
    hits = current_app.extensions.setdefault("rate_limits", {})
    now = time.monotonic()
    if len(hits) > 10_000:  # drop stale entries so memory stays bounded
        for stale in [k for k, v in hits.items() if not v or v[-1] < now - 3600]:
            del hits[stale]
    entry = (bucket, request.remote_addr, key)
    recent = [t for t in hits.get(entry, []) if t > now - seconds]
    if len(recent) >= attempts:
        fail("Too many attempts. Please wait a few minutes and try again.", 429)
    recent.append(now)
    hits[entry] = recent
