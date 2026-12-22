import { message } from "antd";
import { useEffect, useState } from "react";
import api from "../api";
import { errorText } from "../constants";
import type { Job } from "../types";

export default function useSavedJobs(enabled: boolean) {
  const [jobs, setJobs] = useState<Job[]>([]);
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
      .get<Job[]>("/saved_jobs")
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
        setJobs((current) => [job, ...current]);
      }
    } catch (error) {
      message.error(errorText(error, "Could not update your saved jobs."));
    }
  };

  return { jobs, loading, isSaved, toggle };
}
