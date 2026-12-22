import { message } from "antd";
import { useEffect, useState } from "react";
import api from "../api";
import { errorText } from "../constants";

export default function useSavedJobs(enabled) {
  const [jobs, setJobs] = useState([]);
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
      .get("/saved_jobs")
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

  const isSaved = (job) => jobs.some((saved) => saved.job_id === job.job_id);

  const toggle = async (job) => {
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
