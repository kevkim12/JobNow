import { message } from "antd";
import { useEffect, useState } from "react";
import api from "../api";
import { errorText } from "../constants";
import type { Job, SavedJob } from "../types";

export default function useSavedJobs(enabled: boolean) {
  const [jobs, setJobs] = useState<SavedJob[]>([]);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) {
      setJobs([]);
      setLoading(false);
      return;
    }
    let isCurrent = true;
    setLoading(true);
    api
      .get<SavedJob[]>("/saved_jobs")
      .then(({ data }) => isCurrent && setJobs(data))
      .catch(
        (error) =>
          isCurrent &&
          message.error(errorText(error, "Could not load saved jobs."))
      )
      .finally(() => isCurrent && setLoading(false));
    return () => {
      isCurrent = false;
    };
  }, [enabled]);

  const isSaved = (job: Job) => jobs.some((saved) => saved.job_id === job.job_id);

  const toggle = async (job: Job) => {
    try {
      if (isSaved(job)) {
        await api.delete("/saved_jobs", { params: { job_id: job.job_id } });
        setJobs((current) =>
          current.filter((saved) => saved.job_id !== job.job_id)
        );
      } else {
        await api.put("/saved_jobs", job);
        setJobs((current) => [
          { ...job, status: "saved", notes: "" },
          ...current,
        ]);
      }
    } catch (error) {
      message.error(errorText(error, "Could not update your saved jobs."));
    }
  };

  const update = async (
    job: SavedJob,
    changes: Partial<Pick<SavedJob, "status" | "notes">>
  ) => {
    try {
      await api.patch("/saved_jobs", { job_id: job.job_id, ...changes });
      setJobs((current) =>
        current.map((item) =>
          item.job_id === job.job_id ? { ...item, ...changes } : item
        )
      );
      message.success("Updated.");
      return true;
    } catch (error) {
      message.error(errorText(error, "Could not update that job."));
      return false;
    }
  };

  return { jobs, loading, isSaved, toggle, update };
}
