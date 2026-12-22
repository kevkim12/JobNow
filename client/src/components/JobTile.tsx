import {
  BankOutlined,
  BookFilled,
  BookOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  ExportOutlined,
} from "@ant-design/icons";
import { useState } from "react";
import type { Job } from "../types";

function formatJobType(jobType: string | null) {
  if (!jobType) {
    return "Role type not listed";
  }

  return jobType
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

export default function JobTile({
  job,
  saved,
  onToggleSaved,
}: {
  job: Job;
  saved?: boolean;
  onToggleSaved?: (job: Job) => void;
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const location = [job.job_city, job.job_state, job.job_country]
    .filter(Boolean)
    .join(", ");
  const companyInitial = (job.employer_name || "J")[0].toUpperCase();

  return (
    <article className="surface-card overflow-hidden p-5 transition hover:shadow-md">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
          {job.employer_logo && !logoFailed ? (
            <img
              src={job.employer_logo}
              alt={`${job.employer_name} logo`}
              onError={() => setLogoFailed(true)}
              className="h-12 w-12 object-contain"
            />
          ) : (
            <span className="text-2xl font-black text-slate-950 dark:text-slate-100">
              {companyInitial}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-slate-500 dark:text-slate-400">
                <BankOutlined />
                {job.employer_name || "Company not listed"}
              </p>
              <h2 className="mt-2 text-2xl font-black leading-tight text-slate-950 dark:text-slate-100">
                {job.job_title || "Untitled role"}
              </h2>
            </div>
            <div className="flex shrink-0 gap-2">
              {onToggleSaved && (
                <button
                  type="button"
                  aria-label={saved ? "Remove saved job" : "Save job"}
                  className={`icon-button ${saved ? "icon-button-on" : ""}`}
                  onClick={() => onToggleSaved(job)}
                >
                  {saved ? <BookFilled /> : <BookOutlined />}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  job.job_apply_link &&
                  window.open(job.job_apply_link, "_blank", "noopener,noreferrer")
                }
                disabled={!job.job_apply_link}
                className="primary-action min-w-32 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
              >
                Apply
                <ExportOutlined />
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-2 rounded-md bg-slate-100 px-3 py-2 dark:bg-slate-800">
              <ClockCircleOutlined className="text-teal-600" />
              {formatJobType(job.job_employment_type)}
            </span>
            <span className="inline-flex items-center gap-2 rounded-md bg-slate-100 px-3 py-2 dark:bg-slate-800">
              <EnvironmentOutlined className="text-orange-600" />
              {location || "Location not listed"}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
