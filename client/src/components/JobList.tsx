import { SearchOutlined } from "@ant-design/icons";
import { message } from "antd";
import { useEffect, useRef, useState } from "react";
import { NavLink, useSearchParams } from "react-router-dom";
import { errorText } from "../constants";
import useSavedJobs from "../hooks/useSavedJobs";
import {
  DATES,
  JOB_TYPES,
  addRecent,
  cachedResults,
  fetchPage,
  fromParams,
  lastSearch,
  recentSearches,
  remember,
  toQuery,
  type Filters,
  type Results,
} from "../jobSearch";
import { useAuth } from "./AuthContext";
import JobSearches from "./jobs/JobSearches";
import JobTile from "./JobTile";
import Page, { EmptyState } from "./layout/Page";

const popularSearches = ["Warehouse", "Retail", "Remote support"];

interface Search extends Results {
  status: "idle" | "loading" | "done" | "error";
  query: string;
  error?: string;
}

const EMPTY: Search = {
  status: "idle",
  query: "",
  jobs: [],
  page: 0,
  hasMore: false,
};

export default function JobList() {
  const { isLoggedIn } = useAuth();
  const saved = useSavedJobs(isLoggedIn);
  // The address holds the search, so it survives reloads and the back button.
  const [params, setParams] = useSearchParams();
  const query = toQuery(fromParams(params));
  const [form, setForm] = useState<Filters>(() => fromParams(params));
  const [search, setSearch] = useState<Search>(EMPTY);
  const [recent, setRecent] = useState(recentSearches);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef("");

  useEffect(() => {
    latest.current = query;
    setLoadingMore(false);
    setForm(fromParams(new URLSearchParams(query)));
    if (!query) {
      // Coming back to the page brings the last search with it.
      if (lastSearch()) {
        setParams(new URLSearchParams(lastSearch()), { replace: true });
      } else {
        setSearch(EMPTY);
      }
      return;
    }
    addRecent(query);
    setRecent(recentSearches());
    const known = cachedResults(query);
    if (known) {
      setSearch({ status: "done", query, ...known });
      return;
    }
    setSearch({ ...EMPTY, status: "loading", query });
    fetchPage(query, 1)
      .then((found) => {
        remember(query, found);
        if (latest.current === query) {
          setSearch({ status: "done", query, ...found });
        }
      })
      .catch((error) => {
        if (latest.current !== query) return;
        setSearch({
          ...EMPTY,
          status: "error",
          query,
          error: errorText(error, "Unable to reach job search right now."),
        });
      });
  }, [query, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = (filters: Filters) => {
    const next = toQuery(filters);
    if (!new URLSearchParams(next).get("q")) {
      message.error("Please enter a search query.");
      return;
    }
    if (next === query) {
      setAttempt((value) => value + 1); // try again after a failure
    } else {
      setParams(new URLSearchParams(next));
    }
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const found = await fetchPage(query, search.page + 1);
      const seen = new Set(search.jobs.map((job) => job.job_id));
      const results = {
        jobs: [
          ...search.jobs,
          ...found.jobs.filter((job) => !seen.has(job.job_id)),
        ],
        page: found.page,
        hasMore: found.hasMore,
      };
      remember(query, results);
      if (latest.current === query) {
        setSearch({ status: "done", query, ...results });
      }
    } catch (error) {
      message.error(errorText(error, "Could not load more jobs."));
    } finally {
      if (latest.current === query) setLoadingMore(false);
    }
  };

  const bind = (key: string) => ({
    value: form[key] ?? "",
    onChange: (event: { target: { value: string } }) =>
      setForm({ ...form, [key]: event.target.value }),
  });

  const { status, jobs } = search;

  return (
    <Page
      eyebrow="Job search"
      title="Search roles with a sharper view."
      intro="Find full-time, part-time and remote opportunities with direct application links."
      actions={
        isLoggedIn && (
          <NavLink to="/saved?tab=jobs" className="secondary-action">
            My applications ({saved.jobs.length})
          </NavLink>
        )
      }
    >
      <form
        role="search"
        className="surface-card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6"
        onSubmit={(event) => {
          event.preventDefault();
          run(form);
        }}
      >
        <input
          type="search"
          aria-label="Search jobs"
          placeholder="Role, company or keyword"
          maxLength={100}
          className="field-input lg:col-span-4"
          {...bind("q")}
        />
        <input
          aria-label="Location"
          placeholder="City or state"
          maxLength={100}
          className="field-input lg:col-span-2"
          {...bind("location")}
        />
        <select
          aria-label="Job type"
          className="field-input lg:col-span-2"
          {...bind("type")}
        >
          <option value="">Any job type</option>
          {JOB_TYPES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Date posted"
          className="field-input"
          {...bind("posted")}
        >
          <option value="">Any time</option>
          {DATES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 font-bold">
          <input
            type="checkbox"
            className="h-5 w-5 accent-teal-500"
            checked={form.remote === "true"}
            onChange={(event) =>
              setForm({ ...form, remote: event.target.checked ? "true" : "" })
            }
          />
          Remote only
        </label>
        <button type="submit" className="primary-action lg:col-span-2">
          <SearchOutlined />
          Search
        </button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2">
        {popularSearches.map((term) => (
          <button
            key={term}
            type="button"
            className="small-action"
            onClick={() => run({ q: term })}
          >
            {term}
          </button>
        ))}
      </div>
      <JobSearches
        current={fromParams(params)}
        recent={recent}
        isLoggedIn={isLoggedIn}
        onRun={run}
      />

      {status === "idle" && (
        <EmptyState title="Start with a job search.">
          Try a role, company, skill, or one of the quick searches above.
        </EmptyState>
      )}
      {status === "loading" && (
        <EmptyState title="Searching listings…">
          Pulling fresh job results.
        </EmptyState>
      )}
      {status === "error" && (
        <div role="alert">
          <EmptyState title="The search did not work.">
            {search.error}
          </EmptyState>
        </div>
      )}
      {status === "done" && jobs.length === 0 && (
        <EmptyState title="No jobs found.">
          Try fewer filters or a different keyword.
        </EmptyState>
      )}
      {jobs.length > 0 && (
        <>
          <p className="mb-3 text-sm font-bold text-slate-500 dark:text-slate-400">
            {jobs.length} roles shown
          </p>
          <div className="grid gap-4">
            {jobs.map((job) => (
              <JobTile
                key={job.job_id}
                job={job}
                saved={saved.isSaved(job)}
                onToggleSaved={isLoggedIn ? saved.toggle : undefined}
              />
            ))}
          </div>
          {search.hasMore && (
            <div className="mt-6 text-center">
              <button
                type="button"
                className="secondary-action"
                disabled={loadingMore}
                onClick={loadMore}
              >
                {loadingMore ? "Loading…" : "Load more jobs"}
              </button>
            </div>
          )}
        </>
      )}
    </Page>
  );
}
