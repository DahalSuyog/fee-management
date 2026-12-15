"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { onDataChanged } from "./data-events";

interface Result<T> {
  key: string | null;
  data?: T;
  error?: string;
}

/**
 * Loads `path` (query string included) from the API and reloads whenever the
 * path changes. Pass null to skip loading. While a new request is running the
 * previous data stays available, so tables don't flash empty between pages.
 *
 * It also reloads when data changes elsewhere (notifyDataChanged, e.g. after a
 * payment, in this tab or another one) and when the tab becomes visible
 * again, so totals such as the dashboard's are never left stale.
 */
export function useApiData<T>(path: string | null) {
  const [version, setVersion] = useState(0);
  const requestKey = path ? `${path}#${version}` : null;
  const [result, setResult] = useState<Result<T>>({ key: null });

  useEffect(() => {
    if (!path || !requestKey) return;
    let cancelled = false;
    api<T>(path).then(
      (data) => !cancelled && setResult({ key: requestKey, data }),
      (err: Error) =>
        !cancelled &&
        setResult((prev) => ({ ...prev, key: requestKey, error: err.message })),
    );
    return () => {
      cancelled = true;
    };
  }, [path, requestKey]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!path) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    const unsubscribe = onDataChanged(reload);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [path, reload]);
  const current = result.key === requestKey;

  return {
    data: result.data,
    error: current ? result.error : undefined,
    loading: requestKey !== null && !current,
    reload,
  };
}
