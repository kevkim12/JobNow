import { Spin } from "antd";
import { useState } from "react";
import { NavLink } from "react-router-dom";
import useSavedJobs from "../../hooks/useSavedJobs";
import type { ApplicationStatus, SavedJob } from "../../types";
import JobTile from "../JobTile";
import { EmptyState } from "../layout/Page";

const STATUSES: [ApplicationStatus, string][] = [
  ["saved", "Saved"],
  ["applied", "Applied"],
  ["interviewing", "Interviewing"],
  ["offer", "Offer"],
  ["rejected", "Rejected"],
];

type Update = (
  job: SavedJob,
  changes: Partial<Pick<SavedJob, "status" | "notes">>
) => Promise<boolean>;

function Progress({ job, onUpdate }: { job: SavedJob; onUpdate: Update }) {
  const [notes, setNotes] = useState(job.notes);

  return (
    <div className="mt-4 grid items-end gap-3 border-t border-slate-200 pt-4 sm:grid-cols-[12rem_1fr_auto] dark:border-slate-700">
      <label className="field-label">
        Status
        <select
          className="field-input"
          value={job.status}
          onChange={(event) =>
            onUpdate(job, {
              status: event.target.value as ApplicationStatus,
            })
          }
        >
          {STATUSES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="field-label">
        Notes
        <textarea
          rows={1}
          maxLength={2000}
          className="field-input"
          placeholder="Contacts, dates, next steps"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
      <button
        type="button"
        className="small-action min-h-12"
        disabled={notes.trim() === job.notes}
        onClick={() => onUpdate(job, { notes: notes.trim() })}
      >
        Save notes
      </button>
    </div>
  );
}

export default function JobTracker() {
  const { jobs, loading, toggle, update } = useSavedJobs(true);
  const [filter, setFilter] = useState<ApplicationStatus | "">("");

  if (loading) {
    return <Spin className="block py-12 text-center" />;
  }
  if (jobs.length === 0) {
    return (
      <EmptyState title="No saved jobs yet.">
        <NavLink to="/jobs" className="secondary-action mt-4">
          Search jobs
        </NavLink>
      </EmptyState>
    );
  }
  const shown = jobs.filter((job) => !filter || job.status === filter);

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {[["", "All"] as const, ...STATUSES].map(([value, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={filter === value}
            className={`small-action ${filter === value ? "small-action-main" : ""}`}
            onClick={() => setFilter(value)}
          >
            {label} (
            {jobs.filter((job) => !value || job.status === value).length})
          </button>
        ))}
      </div>
      <div className="grid gap-4">
        {shown.length === 0 && <EmptyState title="Nothing at this stage." />}
        {shown.map((job) => (
          <JobTile
            key={job.job_id}
            job={job}
            saved
            onToggleSaved={() => toggle(job)}
          >
            <Progress job={job} onUpdate={update} />
          </JobTile>
        ))}
      </div>
    </>
  );
}
