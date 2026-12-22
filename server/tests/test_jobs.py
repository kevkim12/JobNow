import pytest

JOB = {"job_id": "a/b==", "job_title": "Cashier", "job_apply_link": "https://example.test/apply"}


def test_search_needs_a_configured_key(client):
    assert client.get("/jobs/search?q=retail").status_code == 503


def test_search_keeps_only_safe_fields(client, monkeypatch):
    monkeypatch.setenv("RAPIDAPI_KEY", "test-key")
    raw = {**JOB, "job_apply_link": "javascript:alert(1)", "extra": "x"}
    monkeypatch.setattr("jobs.fetch_jobs", lambda query, key: [raw])
    [job] = client.get("/jobs/search?q=retail").json
    assert job["job_apply_link"] is None and "extra" not in job


@pytest.mark.parametrize("error", [OSError("down"), KeyError("data")])
def test_search_failures_are_reported(client, monkeypatch, error):
    def broken(query, key):
        raise error

    monkeypatch.setenv("RAPIDAPI_KEY", "test-key")
    monkeypatch.setattr("jobs.fetch_jobs", broken)
    assert client.get("/jobs/search?q=retail").status_code == 502


def test_jobs_can_be_saved_and_removed(client, account):
    headers, other = account(), account("Other")
    client.put("/saved_jobs", json=JOB, headers=headers)
    client.put("/saved_jobs", json=JOB, headers=headers)
    assert [j["job_id"] for j in client.get("/saved_jobs", headers=headers).json] == ["a/b=="]
    assert client.get("/saved_jobs", headers=other).json == []
    client.delete("/saved_jobs", query_string={"job_id": "a/b=="}, headers=headers)
    assert client.get("/saved_jobs", headers=headers).json == []
