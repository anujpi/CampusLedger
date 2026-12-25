import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";

interface SpringPage<T> {
  content: T[];
  last: boolean;
}

/** Pages a Spring `Page` endpoint. A changed `refreshKey` starts again from the first page. */
export function useInfiniteScroll<T extends { id: number }>(endpoint: string, refreshKey?: unknown) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(true);
  const [sentinel, loaderRef] = useState<HTMLDivElement | null>(null);
  const next = useRef(0);
  const busy = useRef(false);
  const done = useRef(false);
  const generation = useRef(0);

  const loadMore = useCallback(async () => {
    if (busy.current || done.current) return;
    busy.current = true;
    const mine = generation.current;
    const page = next.current;
    setLoading(true);
    setError("");
    try {
      const data = await api<SpringPage<T>>(`${endpoint}?page=${page}&size=10`);
      if (mine !== generation.current) return;
      // rows can shift between pages when new ones arrive, so drop any already shown
      setItems((prev) => {
        const seen = new Set(page ? prev.map((i) => i.id) : []);
        return [...(page ? prev : []), ...data.content.filter((i) => !seen.has(i.id))];
      });
      next.current = page + 1;
      done.current = data.last;
      setHasMore(!data.last);
    } catch (e) {
      if (mine === generation.current) setError(errorMessage(e));
    } finally {
      if (mine === generation.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  }, [endpoint]);

  useEffect(() => {
    generation.current++;
    next.current = 0;
    busy.current = false;
    done.current = false;
    loadMore();
  }, [loadMore, refreshKey]);

  // not while an error is showing, or a failing request would retry in a loop
  useEffect(() => {
    if (!sentinel || loading || error || !hasMore || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore());
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sentinel, loading, error, hasMore, loadMore]);

  return { items, loading, error, hasMore, loadMore, loaderRef };
}
