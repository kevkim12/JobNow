import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api, { TOKEN_KEY } from "../api";
import { AuthProvider } from "../components/AuthContext";
import JobList from "../components/JobList";
import JobTracker from "../components/jobs/JobTracker";
import { salaryLabel } from "../components/jobs/jobFormat";
import type { Job } from "../types";

const job: Job = {
  job_id: "a",
  employer_name: "Shop",
  employer_logo: null,
  job_apply_link: "https://example.test",
  job_employment_type: "FULLTIME",
  job_title: "Cashier",
  job_city: "Austin",
  job_state: "TX",
  job_country: "US",
  job_description: "Serve customers.",
  job_posted_at_datetime_utc: "2026-12-01T00:00:00Z",
  job_min_salary: 15,
  job_max_salary: 18,
  job_salary_period: "HOUR",
  job_is_remote: false,
};

const second = { ...job, job_id: "b", job_title: "Stocker" };

const page = (jobs: Job[], number: number, hasMore: boolean) => ({
  data: { jobs, page: number, hasMore },
});

const show = (path = "/jobs") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <JobList />
      </AuthProvider>
    </MemoryRouter>
  );

describe("job search", () => {
  it("sends the filters and loads the next page", async () => {
    const get = vi
      .spyOn(api, "get")
      .mockResolvedValueOnce(page([job], 1, true))
      .mockResolvedValueOnce(page([job, second], 2, false));
    show("/jobs?q=cashier&remote=true");

    fireEvent.click(await screen.findByRole("button", { name: "Load more jobs" }));
    expect(await screen.findByText("Stocker")).toBeTruthy();
    expect(screen.getAllByText("Cashier")).toHaveLength(1);
    expect(get).toHaveBeenLastCalledWith("/jobs/search", {
      params: { q: "cashier", remote: "true", page: 2 },
    });
    expect(screen.queryByRole("button", { name: "Load more jobs" })).toBeNull();
  });

  it("restores the last search without asking again", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue(page([job], 1, false));
    const first = show("/jobs?q=cashier");
    await screen.findByText("Cashier");
    first.unmount();

    show("/jobs");
    expect(await screen.findByText("Cashier")).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("shows the description on request", async () => {
    vi.spyOn(api, "get").mockResolvedValue(page([job], 1, false));
    show("/jobs?q=cashier");
    fireEvent.click(await screen.findByRole("button", { name: "Details" }));
    expect(await screen.findByText("Serve customers.")).toBeTruthy();
  });

  it("formats pay only when it is listed", () => {
    expect(salaryLabel(job)).toBe("$15 – $18 an hour");
    expect(
      salaryLabel({ ...job, job_min_salary: null, job_max_salary: null })
    ).toBeNull();
  });
});

describe("application tracker", () => {
  it("records a new status", async () => {
    window.localStorage.setItem(TOKEN_KEY, "abc");
    vi.spyOn(api, "get").mockResolvedValue({
      data: [{ ...job, status: "saved", notes: "" }],
    });
    const patch = vi.spyOn(api, "patch").mockResolvedValue({ data: "" });
    render(
      <MemoryRouter>
        <JobTracker />
      </MemoryRouter>
    );
    fireEvent.change(await screen.findByLabelText("Status"), {
      target: { value: "applied" },
    });

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Applied \(1\)/ })).toBeTruthy()
    );
    expect(patch).toHaveBeenCalledWith("/saved_jobs", {
      job_id: "a",
      status: "applied",
    });
  });
});
