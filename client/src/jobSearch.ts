// What a job search is, and what the browser remembers about past ones.
import api from "./api";
import type { Job, JobPage } from "./types";

export const FILTER_KEYS = ["q", "location", "remote", "type", "posted"];

export const JOB_TYPES: [string, string][] = [
  ["FULLTIME", "Full-time"],
  ["PARTTIME", "Part-time"],
  ["CONTRACTOR", "Contract"],
  ["INTERN", "Internship"],
];

export const DATES: [string, string][] = [
  ["today", "Today"],
  ["3days", "Last 3 days"],
  ["week", "This week"],
  ["month", "This month"],
];

export type Filters = Record<string, string>;

/** The set filters, in a fixed order, so equal searches look equal. */
export const toQuery = (filters: Filters) =>
  new URLSearchParams(
    FILTER_KEYS.filter((key) => filters[key]?.trim()).map((key) => [
      key,
      filters[key].trim(),
    ])
  ).toString();

export const fromParams = (params: URLSearchParams): Filters =>
  Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) ?? ""]));

export function describeSearch(filters: Filters) {
  const label = (options: [string, string][], value: string) =>
    options.find(([key]) => key === value)?.[1];
  return [
    filters.q,
    filters.location,
    filters.remote && "Remote",
    label(JOB_TYPES, filters.type),
    label(DATES, filters.posted),
  ]
    .filter(Boolean)
    .join(" · ");
}

export interface Results {
  jobs: Job[];
  page: number;
  hasMore: boolean;
}

const RECENT_KEY = "jobs:recent";
const MAX_RECENT = 5;
const results = new Map<string, Results>();
const inFlight = new Map<string, Promise<JobPage>>();
let last = "";

export function clearJobHistory() {
  results.clear();
  inFlight.clear();
  last = "";
  window.localStorage.removeItem(RECENT_KEY);
}

export const lastSearch = () => last;
export const cachedResults = (query: string) => results.get(query);
export const remember = (query: string, value: Results) => {
  results.set(query, value);
};

export function recentSearches(): string[] {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(RECENT_KEY) ?? "[]"
    ) as unknown;
    return Array.isArray(stored)
      ? stored.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function addRecent(query: string) {
  last = query;
  const next = [query, ...recentSearches().filter((item) => item !== query)];
  window.localStorage.setItem(
    RECENT_KEY,
    JSON.stringify(next.slice(0, MAX_RECENT))
  );
}

/** One page of results. Identical requests made together share one call. */
export function fetchPage(query: string, page: number): Promise<JobPage> {
  const params = { ...Object.fromEntries(new URLSearchParams(query)), page };
  const key = `${query}#${page}`;
  let request = inFlight.get(key);
  if (!request) {
    request = api
      .get<JobPage>("/jobs/search", { params })
      .then(({ data }) => data)
      .finally(() => inFlight.delete(key));
    inFlight.set(key, request);
  }
  return request;
}
