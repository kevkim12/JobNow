import io

import pytest
from PIL import Image

GIG = {"subject": "Move a sofa", "location": "L", "description": "D", "price": 60}


def picture(format="JPEG", size=(2400, 1200), **options):
    out = io.BytesIO()
    Image.new("RGB", size, "teal").save(out, format, **options)
    return out.getvalue()


def upload(client, headers, data, gig=1):
    return client.post(
        f"/gigs/{gig}/photos",
        data={"photo": (io.BytesIO(data), "p.jpg")},
        headers=headers,
        content_type="multipart/form-data",
    )


@pytest.fixture
def owner(client, account):
    headers = account()
    client.post("/gigs", json=GIG, headers=headers)
    return headers


def test_a_photo_is_shrunk_and_its_location_removed(client, owner):
    exif = Image.Exif()
    exif[0x010E] = "where I live"
    photo_id = upload(client, owner, picture(exif=exif)).json["id"]
    assert client.get("/gigs/1").json["photos"] == [photo_id]

    response = client.get(f"/photos/{photo_id}")
    assert response.headers["Content-Type"] == "image/jpeg"
    saved = Image.open(io.BytesIO(response.data))
    assert saved.size == (1600, 800) and not saved.getexif()


@pytest.mark.parametrize("data", [b"not a picture", b"<svg/>", picture("GIF")])
def test_other_files_are_rejected(client, owner, data):
    assert upload(client, owner, data).status_code == 400


def test_there_is_a_limit_per_gig(client, owner):
    codes = [upload(client, owner, picture(size=(10, 10))).status_code for _ in range(4)]
    assert codes == [201, 201, 201, 400]


def test_only_the_owner_manages_photos(client, account, owner):
    other = account("Other")
    photo_id = upload(client, owner, picture(size=(10, 10))).json["id"]
    assert upload(client, other, picture(size=(10, 10))).status_code == 403
    url = f"/gigs/1/photos/{photo_id}"
    assert client.delete(url, headers=other).status_code == 403
    assert client.delete(url, headers=owner).status_code == 204
    assert client.get(f"/photos/{photo_id}").status_code == 404


def test_large_bodies_are_refused(client, owner):
    assert upload(client, owner, b"x" * (6 * 1024 * 1024)).status_code == 413
    big = {**GIG, "description": "x" * 100_000}
    assert client.post("/gigs", json=big, headers=owner).status_code == 413
