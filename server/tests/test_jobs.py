import pytest

JOB = {
    "job_id": "a/b==",
    "job_title": "Cashier",
    "job_apply_link": "https://example.test/apply",
    "job_description": "Serve customers.",
    "job_min_salary": 15,
    "job_salary_period": "HOUR",
    "job_is_remote": False,
}


@pytest.fixture
def api(monkeypatch):
    """A stand-in for JSearch that records what it was asked."""
    calls = []
    results = [JOB]

    def fake(params, key):
        calls.append(params)
        return results

    monkeypatch.setenv("RAPIDAPI_KEY", "test-key")
    monkeypatch.setattr("jobs.fetch_jobs", fake)
    return calls, results


def search(client, **query):
    return client.get("/jobs/search", query_string={"q": "retail", **query})


def test_search_needs_a_configured_key(client):
    assert search(client).status_code == 503


def test_search_keeps_only_safe_fields(client, api):
    api[1][:] = [
        {**JOB, "job_apply_link": "javascript:alert(1)", "job_min_salary": "lots",
         "job_description": "x" * 20_000, "extra": "x"}
    ]
    [job] = search(client).json["jobs"]
    assert job["job_apply_link"] is None and job["job_min_salary"] is None
    assert len(job["job_description"]) == 10_000 and "extra" not in job


def test_filters_are_translated_for_the_api(client, api):
    search(client, location="Austin", remote="true", type="FULLTIME", posted="week", page="2")
    assert api[0] == [{
        "query": "retail in Austin", "work_from_home": "true", "employment_types": "FULLTIME",
        "date_posted": "week", "page": 2, "num_pages": 1,
    }]


@pytest.mark.parametrize("change", [{"q": " "}, {"type": "x"}, {"posted": "x"}, {"page": "x"}])
def test_bad_filters_are_rejected_without_using_quota(client, api, change):
    assert search(client, **change).status_code == 400
    assert api[0] == []


def test_repeat_searches_are_served_from_the_cache(client, api):
    for q in ("retail", "Retail", "RETAIL"):
        assert search(client, q=q).status_code == 200
    search(client, page="2")
    assert len(api[0]) == 2


def test_there_is_more_only_after_a_full_page(client, api):
    assert search(client).json["hasMore"] is False
    api[1][:] = [{**JOB, "job_id": str(n)} for n in range(10)]
    assert search(client, q="other").json["hasMore"] is True


@pytest.mark.parametrize("error", [OSError("down"), KeyError("data")])
def test_search_failures_are_reported(client, monkeypatch, error):
    def broken(params, key):
        raise error

    monkeypatch.setenv("RAPIDAPI_KEY", "test-key")
    monkeypatch.setattr("jobs.fetch_jobs", broken)
    assert search(client).status_code == 502


def saved(client, headers):
    return client.get("/saved_jobs", headers=headers).json


def test_jobs_can_be_saved_and_removed(client, account):
    headers, other = account(), account("Other")
    client.put("/saved_jobs", json=JOB, headers=headers)
    client.put("/saved_jobs", json=JOB, headers=headers)
    assert [(j["job_id"], j["status"]) for j in saved(client, headers)] == [("a/b==", "saved")]
    assert saved(client, other) == []
    client.delete("/saved_jobs", query_string={"job_id": "a/b=="}, headers=headers)
    assert saved(client, headers) == []


def test_an_application_can_be_tracked(client, account):
    headers, other = account(), account("Other")
    client.put("/saved_jobs", json=JOB, headers=headers)

    def track(who, **change):
        return client.patch("/saved_jobs", json={"job_id": "a/b==", **change}, headers=who)

    assert track(headers, status="applied").status_code == 204
    assert track(headers, notes="Called on Monday").status_code == 204
    [job] = saved(client, headers)
    assert (job["status"], job["notes"]) == ("applied", "Called on Monday")
    assert track(other, status="offer").status_code == 404
    assert track(headers, status="hired").status_code == 400
    assert track(headers).status_code == 400


def test_job_searches_are_saved_per_user(client, account):
    headers, other = account(), account("Other")
    body = {"name": "Remote", "filters": {"q": "support", "remote": "true", "junk": "x"}}
    created = client.post("/job_searches", json=body, headers=headers)
    assert created.json["filters"] == {"q": "support", "remote": "true"}
    assert client.get("/job_searches", headers=other).json == []
    client.delete("/job_searches/1", headers=other)
    assert len(client.get("/job_searches", headers=headers).json) == 1
    bad = {"name": "x", "filters": {"remote": "true"}}
    assert client.post("/job_searches", json=bad, headers=headers).status_code == 400
