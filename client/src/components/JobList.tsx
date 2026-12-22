import { SearchOutlined } from "@ant-design/icons";
import { message } from "antd";
import { useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import api from "../api";
import { errorText } from "../constants";
import useSavedJobs from "../hooks/useSavedJobs";
import { useAuth } from "./AuthContext";
import JobTile from "./JobTile";
import Page, { EmptyState } from "./layout/Page";
import type { Job } from "../types";

const popularSearches = ["Warehouse", "Retail", "Remote support"];

interface Search {
  status: "idle" | "loading" | "done" | "error";
  jobs: Job[];
  term?: string;
  error?: string;
}

export default function JobList() {
  const { isLoggedIn } = useAuth();
  const saved = useSavedJobs(isLoggedIn);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<Search>({ status: "idle", jobs: [] });
  const latest = useRef(0);

  const runSearch = async (text: string) => {
    const term = text.trim();
    if (!term) {
      message.error("Please enter a search query.");
      return;
    }
    // Only the newest search may update the page.
    const id = ++latest.current;
    setSearch({ status: "loading", jobs: [] });
    try {
      const { data } = await api.get<Job[]>("/jobs/search", { params: { q: term } });
      if (id === latest.current) {
        setSearch({ status: "done", jobs: data, term });
      }
    } catch (error) {
      if (id === latest.current) {
        setSearch({
          status: "error",
          jobs: [],
          term,
          error: errorText(error, "Unable to reach job search right now."),
        });
      }
    }
  };

  const { status, jobs } = search;

  return (
    <Page
      eyebrow="Job search"
      title="Search roles with a sharper view."
      intro="Find full-time, part-time and remote opportunities with direct application links."
      actions={
        isLoggedIn && (
          <NavLink to="/saved?tab=jobs" className="secondary-action">
            Saved jobs ({saved.jobs.length})
          </NavLink>
        )
      }
    >
      <form
        role="search"
        className="search-panel"
        onSubmit={(event) => {
          event.preventDefault();
          runSearch(query);
        }}
      >
        <input
          type="search"
          aria-label="Search jobs"
          placeholder="Search by role, company or keyword"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="search-input"
        />
        <button type="submit" className="primary-action">
          <SearchOutlined />
          Search
        </button>
      </form>
      <div className="mb-6 mt-3 flex flex-wrap gap-2">
        {popularSearches.map((term) => (
          <button
            key={term}
            type="button"
            className="small-action"
            onClick={() => {
              setQuery(term);
              runSearch(term);
            }}
          >
            {term}
          </button>
        ))}
      </div>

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
          <EmptyState title="The search did not work.">{search.error}</EmptyState>
        </div>
      )}
      {status === "done" && jobs.length === 0 && (
        <EmptyState title={`No jobs found for “${search.term}”.`}>
          Try a broader role or a different keyword.
        </EmptyState>
      )}
      {jobs.length > 0 && (
        <>
          <p className="mb-3 text-sm font-bold text-slate-500 dark:text-slate-400">
            {jobs.length} roles found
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
        </>
      )}
    </Page>
  );
}
