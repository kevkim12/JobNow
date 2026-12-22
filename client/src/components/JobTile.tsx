import {
  BankOutlined,
  BookFilled,
  BookOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  ExportOutlined,
} from "@ant-design/icons";
import { Modal } from "antd";
import { useState, type ReactNode } from "react";
import type { Job } from "../types";
import { postedLabel, salaryLabel } from "./jobs/jobFormat";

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
  children,
}: {
  job: Job;
  saved?: boolean;
  onToggleSaved?: (job: Job) => void;
  children?: ReactNode;
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const salary = salaryLabel(job);
  const posted = postedLabel(job);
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
            {job.job_is_remote && <span className="tag bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200">Remote</span>}
            {salary && <span className="tag bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300">{salary}</span>}
            {posted && <span className="self-center">{posted}</span>}
            {job.job_description && (
              <button type="button" className="small-action" onClick={() => setOpen(true)}>
                Details
              </button>
            )}
          </div>
        </div>
      </div>
      {children}
      <Modal
        title={job.job_title || "Job details"}
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        width={720}
      >
        <p className="font-bold">
          {[job.employer_name, location, salary, posted].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-3 max-h-[60vh] overflow-y-auto whitespace-pre-line break-words">
          {job.job_description}
        </p>
      </Modal>
    </article>
  );
}
