import { useCallback, useEffect, useRef, useState } from "react";
import api from "../api";
import { errorText } from "../constants";

/**
 * Loads a URL, then reloads it on a timer while the tab is visible.
 * Pass null to load nothing.
 */
export default function usePolling<T>(url: string | null, seconds: number) {
  const [state, setState] = useState<{
    url: string | null;
    data?: T;
    error?: string;
  }>({ url: null });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    if (!url) return;
    try {
      const { data } = await api.get<T>(url);
      if (id === latest.current) setState({ url, data });
    } catch (failure) {
      if (id !== latest.current) return;
      // A failed refresh keeps what is already on screen.
      setState((current) =>
        current.url === url && current.data
          ? current
          : { url, error: errorText(failure, "Could not load this.") }
      );
    }
  }, [url]);

  useEffect(() => {
    reload();
    if (!url) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) reload();
    }, seconds * 1000);
    return () => {
      window.clearInterval(timer);
      latest.current += 1;
    };
  }, [reload, url, seconds]);

  // Never show one address's data under another.
  const current = state.url === url ? state : { data: undefined, error: undefined };
  return { data: current.data, error: current.error, reload };
}
