import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";

/**
 * GET `path` on mount and when it or `refreshKey` changes; null loads nothing.
 * `reload` keeps the old data on screen, and only the latest answer for the current path counts.
 */
export function useLoad<T>(path: string | null, refreshKey?: unknown) {
  const [state, setState] = useState<{ path: string | null; data?: T; error: string }>({ path, error: "" });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (path === null) return;
    const run = ++latest.current;
    setState((s) => (s.path === path && s.error ? { ...s, error: "" } : s));
    try {
      const data = await api<T>(path);
      if (run === latest.current) setState({ path, data, error: "" });
    } catch (e) {
      if (run === latest.current) setState((s) => ({ path, data: s.path === path ? s.data : undefined, error: errorMessage(e) }));
    }
  }, [path]);

  useEffect(() => {
    void reload();
    const runs = latest;
    return () => {
      runs.current++;
    };
  }, [reload, refreshKey]);

  const current = state.path === path;
  return { data: current ? state.data : undefined, error: current ? state.error : "", reload };
}
