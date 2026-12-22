"""Gig photos, stored in the database after being re-encoded."""

import io
import warnings

from flask import Blueprint, g, jsonify, make_response, request
from PIL import Image, ImageOps

from auth import login_required
from db import get_db
from gigs import require_owner
from ratelimit import limit
from validation import fail

photos = Blueprint("photos", __name__)

MAX_PHOTOS = 3
MAX_UPLOAD = 5 * 1024 * 1024  # bytes
MAX_PIXELS = 30_000_000
MAX_SIDE = 1600
FORMATS = ("JPEG", "PNG", "WEBP")


def reencode(stream, side=MAX_SIDE):
    """Return a fresh, smaller JPEG of an uploaded image.

    Re-encoding discards anything that is not pixels, including the location
    that phone cameras record.
    """
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            image = Image.open(stream, formats=FORMATS)
            if image.width * image.height > MAX_PIXELS:
                fail("That picture has too many pixels.")
            image = ImageOps.exif_transpose(image)
            image.thumbnail((side, side))
            if image.mode != "RGB":
                # Flatten transparency onto white rather than black.
                image = image.convert("RGBA")
                flat = Image.new("RGB", image.size, "white")
                flat.paste(image, mask=image.getchannel("A"))
                image = flat
            out = io.BytesIO()
            image.save(out, "JPEG", quality=82)
    except (
        OSError,
        ValueError,
        SyntaxError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ):
        fail("Upload a JPEG, PNG or WebP picture.")
    return out.getvalue()


@photos.post("/gigs/<int:gig_id>/photos")
@login_required
def add_photo(gig_id):
    require_owner(gig_id)
    limit("photo", 30, 3600, g.user["id"])
    # Other requests are held to a much smaller size; see server.py.
    request.max_content_length = MAX_UPLOAD
    upload = request.files.get("photo")
    if not upload:
        fail("Choose a picture to upload.")
    data = reencode(upload.stream)
    db = get_db()
    # Locking the gig stops two uploads from both taking the last place.
    db.execute("SELECT 1 FROM gigs WHERE id = %s FOR UPDATE", (gig_id,))
    count = db.execute(
        "SELECT COUNT(*) AS n FROM gig_photos WHERE gig_id = %s", (gig_id,)
    ).fetchone()["n"]
    if count >= MAX_PHOTOS:
        fail(f"A gig can have up to {MAX_PHOTOS} photos.")
    photo_id = db.execute(
        "INSERT INTO gig_photos (gig_id, data) VALUES (%s, %s) RETURNING id",
        (gig_id, data),
    ).fetchone()["id"]
    db.commit()
    return jsonify({"id": photo_id}), 201


@photos.delete("/gigs/<int:gig_id>/photos/<int:photo_id>")
@login_required
def delete_photo(gig_id, photo_id):
    require_owner(gig_id)
    db = get_db()
    db.execute(
        "DELETE FROM gig_photos WHERE id = %s AND gig_id = %s", (photo_id, gig_id)
    )
    db.commit()
    return "", 204


@photos.get("/photos/<int:photo_id>")
def show_photo(photo_id):
    row = (
        get_db()
        .execute("SELECT data FROM gig_photos WHERE id = %s", (photo_id,))
        .fetchone()
    )
    if not row:
        fail("Photo not found.", 404)
    response = make_response(bytes(row["data"]))
    response.headers["Content-Type"] = "image/jpeg"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "public, max-age=86400"
    return response
