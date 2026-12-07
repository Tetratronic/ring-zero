"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

/** Ignore obsolete responses when a page, filter, or session changes. */
export function useApiResource<T>(path: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ path: string; data: T | null; error: string | null } | null>(null);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();

    apiFetch(path, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 401 ? "Sign in to see this content." : "We couldn't load this right now.");
        return response.json() as Promise<T>;
      })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, data, error: null });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({ path, data: null, error: error instanceof Error ? error.message : "We couldn't load this right now." });
      });

    return () => controller.abort();
  }, [path, attempt]);

  const reload = useCallback(() => {
    setResult(null);
    setAttempt((value) => value + 1);
  }, []);
  const current = result?.path === path ? result : null;

  return { data: current?.data ?? null, error: current?.error ?? null, loading: path !== null && current === null, reload };
}
