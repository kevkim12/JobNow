import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api";
import { PAGE_SIZE, errorText } from "../constants";
import type { GigPage } from "../types";

// The filters live in the address bar, so they survive paging and reloads.
export default function useGigs(
  view: "all" | "saved" | "mine",
  enabled = true
) {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState<Pick<GigPage, "items" | "total">>({
    items: [],
    total: 0,
  });
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const query = params.toString();
  const page = Number(params.get("page")) || 1;

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  const setFilters = (changes: Record<string, string | number>) => {
    const next = new URLSearchParams(params);
    // A changed filter starts again from the first page.
    next.delete("page");
    Object.entries(changes).forEach(([key, value]) => {
      if (value === "") {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });
    setParams(next);
  };

  useEffect(() => {
    if (!enabled) {
      setResult({ items: [], total: 0 });
      setLoading(false);
      return;
    }
    let isCurrent = true;
    setLoading(true);
    const request = Object.fromEntries(new URLSearchParams(query));
    delete request.tab;
    api
      .get<GigPage>("/gigs", { params: { ...request, view, page_size: PAGE_SIZE } })
      .then(({ data }) => {
        if (!isCurrent) return;
        setError("");
        setResult(data);
      })
      .catch((failure) => {
        if (!isCurrent) return;
        setError(errorText(failure, "Could not load gigs."));
        setResult({ items: [], total: 0 });
      })
      .finally(() => isCurrent && setLoading(false));
    return () => {
      isCurrent = false;
    };
  }, [view, query, enabled, version]);

  // Removing the last gig on a page would otherwise leave it empty.
  useEffect(() => {
    if (!loading && page > 1 && result.items.length === 0 && result.total > 0) {
      setFilters({ page: Math.ceil(result.total / PAGE_SIZE) });
    }
    // Only a finished load can leave a page empty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, result]);

  return { ...result, params, page, loading, error, reload, setFilters };
}

export type GigList = ReturnType<typeof useGigs>;
