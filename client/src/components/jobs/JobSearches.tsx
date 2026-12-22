import { CloseOutlined, SaveOutlined } from "@ant-design/icons";
import { message } from "antd";
import { useEffect, useState } from "react";
import api from "../../api";
import { errorText } from "../../constants";
import { describeSearch, toQuery, type Filters } from "../../jobSearch";
import type { SavedSearch } from "../../types";

/** Saved searches, kept with the account, and recent ones, kept here. */
export default function JobSearches({
  current,
  recent,
  isLoggedIn,
  onRun,
}: {
  current: Filters;
  recent: string[];
  isLoggedIn: boolean;
  onRun: (filters: Filters) => void;
}) {
  const [saved, setSaved] = useState<SavedSearch[]>([]);
  const query = toQuery(current);
  const alreadySaved = saved.some((item) => toQuery(item.filters) === query);

  useEffect(() => {
    if (!isLoggedIn) {
      setSaved([]);
      return;
    }
    let isCurrent = true;
    api
      .get<SavedSearch[]>("/job_searches")
      .then(({ data }) => isCurrent && setSaved(data))
      .catch((error) => console.error("Could not load saved searches:", error));
    return () => {
      isCurrent = false;
    };
  }, [isLoggedIn]);

  const save = async () => {
    try {
      const { data } = await api.post<SavedSearch>("/job_searches", {
        name: describeSearch(current).slice(0, 40),
        filters: Object.fromEntries(new URLSearchParams(query)),
      });
      setSaved((items) => [...items, data]);
      message.success("Search saved.");
    } catch (error) {
      message.error(errorText(error, "Could not save the search."));
    }
  };

  const remove = async (id: number) => {
    try {
      await api.delete(`/job_searches/${id}`);
      setSaved((items) => items.filter((item) => item.id !== id));
    } catch (error) {
      message.error(errorText(error, "Could not remove the search."));
    }
  };

  const label =
    "w-full text-sm font-bold text-slate-500 sm:w-24 dark:text-slate-400";

  return (
    <div className="mb-5 grid gap-2">
      {isLoggedIn && (saved.length > 0 || current.q) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={label}>Saved</span>
          {saved.map((item) => (
            <span key={item.id} className="inline-flex">
              <button
                type="button"
                className="small-action rounded-r-none"
                onClick={() => onRun(item.filters)}
              >
                {item.name}
              </button>
              <button
                type="button"
                className="small-action rounded-l-none border-l-0"
                aria-label={`Delete saved search ${item.name}`}
                onClick={() => remove(item.id)}
              >
                <CloseOutlined />
              </button>
            </span>
          ))}
          {current.q && !alreadySaved && (
            <button type="button" className="small-action gap-2" onClick={save}>
              <SaveOutlined />
              Save this search
            </button>
          )}
        </div>
      )}
      {recent.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={label}>Recent</span>
          {recent.map((item) => {
            const filters = Object.fromEntries(new URLSearchParams(item));
            return (
              <button
                key={item}
                type="button"
                className="small-action"
                onClick={() => onRun(filters)}
              >
                {describeSearch(filters)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
