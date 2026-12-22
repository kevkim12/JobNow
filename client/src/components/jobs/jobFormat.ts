import type { Job } from "../../types";

const PERIODS: Record<string, string> = {
  YEAR: "a year",
  MONTH: "a month",
  WEEK: "a week",
  DAY: "a day",
  HOUR: "an hour",
};

const money = (value: number) =>
  `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** The listed pay, or null when the listing does not say. */
export function salaryLabel(job: Job) {
  const { job_min_salary: low, job_max_salary: high } = job;
  const amounts = [...new Set([low, high].filter((v): v is number => !!v))];
  if (amounts.length === 0) return null;
  const period = PERIODS[job.job_salary_period ?? ""] ?? "";
  return `${amounts.map(money).join(" – ")} ${period}`.trim();
}

export function postedLabel(job: Job) {
  const date = new Date(job.job_posted_at_datetime_utc ?? "");
  if (Number.isNaN(date.getTime())) return null;
  return `Posted ${date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    // The listing gives a day, which a local time zone must not shift.
    timeZone: "UTC",
  })}`;
}
