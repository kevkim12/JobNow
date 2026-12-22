import pytest

GIG = {"subject": "Move a sofa", "location": "Austin", "description": "D", "price": 60}


def save(client, headers, **filters):
    return client.post("/searches", json={"name": "Mine", "filters": filters}, headers=headers)


def alerts(client, headers):
    items = client.get("/notifications", headers=headers).json["items"]
    return [item for item in items if item["kind"] == "match"]


def test_a_matching_gig_raises_one_alert(client, account):
    poster, watcher = account(), account("Other")
    save(client, watcher, q="sofa")
    save(client, watcher, location="austin", max_price="100")
    save(client, poster, q="sofa")

    client.post("/gigs", json=GIG, headers=poster)

    [alert] = alerts(client, watcher)
    assert (alert["gig_id"], alert["gig_subject"]) == (1, "Move a sofa")
    assert alerts(client, poster) == []


def test_other_gigs_raise_nothing(client, account):
    poster, watcher = account(), account("Other")
    save(client, watcher, q="piano")
    save(client, watcher, min_price="100")
    client.post("/gigs", json=GIG, headers=poster)
    assert alerts(client, watcher) == []


@pytest.mark.parametrize(
    "filters", [{}, {"q": ""}, {"category": "x"}, {"max_price": "abc"}, {"q": 5}]
)
def test_bad_searches_are_rejected(client, account, filters):
    assert save(client, account(), **filters).status_code == 400


def test_searches_are_private_and_limited(client, account):
    mine, other = account(), account("Other")
    codes = [save(client, mine, q=str(n)).status_code for n in range(11)]
    assert codes == [201] * 10 + [400]
    assert client.get("/searches", headers=other).json == []
    client.delete("/searches/1", headers=other)
    assert len(client.get("/searches", headers=mine).json) == 10
    assert client.get("/searches").status_code == 401
