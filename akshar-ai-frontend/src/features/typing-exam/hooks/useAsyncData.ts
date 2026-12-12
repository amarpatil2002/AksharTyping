import { useCallback, useEffect, useRef, useState } from "react";

// ======================================================
// Cached async data (stale-while-revalidate)
//
// Why the typing-exam pages flickered: every visit started with
// data = null -> spinner -> content, so the layout jumped each time.
//
// With a cacheKey the hook returns the last result INSTANTLY (loading=false)
// and refreshes it quietly in the background. Without a cacheKey it behaves
// like a plain fetch, so existing callers keep working.
// ======================================================

type CacheEntry = { data: unknown; at: number };

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();

/** Data younger than this is not re-fetched when a page is opened again. */
const FRESH_MS = 30_000;

type Options = {
  /** Same key = same cached data. Include every param, e.g. `exam:${id}`. */
  cacheKey?: string;
};

function load<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;

  const request = fetcher()
    .then((result) => {
      cache.set(key, { data: result, at: Date.now() });
      return result;
    })
    .finally(() => inflight.delete(key));

  inflight.set(key, request);
  return request;
}

/** Warm the cache before a page opens (call on hover / focus). */
export function prefetchAsyncData<T>(key: string, fetcher: () => Promise<T>) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < FRESH_MS) return;
  void load(key, fetcher).catch(() => undefined);
}

/** Drop cached data, e.g. after a mutation or on logout. */
export function clearAsyncCache(prefix?: string) {
  if (!prefix) return cache.clear();
  for (const key of cache.keys()) if (key.startsWith(prefix)) cache.delete(key);
}

export function useAsyncData<T>(
  fetcher: () => Promise<T>,
  deps: ReadonlyArray<unknown> = [],
  options: Options = {},
) {
  const { cacheKey } = options;

  const cached = cacheKey
    ? (cache.get(cacheKey)?.data as T | undefined)
    : undefined;

  const [data, setData] = useState<T | null>(cached ?? null);
  const [loading, setLoading] = useState(cached === undefined);
  const [error, setError] = useState<string | null>(null);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const requestId = useRef(0);

  const run = useCallback(
    async (force: boolean) => {
      const id = ++requestId.current;
      const entry = cacheKey ? cache.get(cacheKey) : undefined;

      if (entry) {
        setData(entry.data as T);
        setLoading(false);
        setError(null);
        // Fresh enough: nothing to do. Otherwise refresh quietly below.
        if (!force && Date.now() - entry.at < FRESH_MS) return;
      } else {
        setData(null);
        setLoading(true);
        setError(null);
      }

      try {
        const result = cacheKey
          ? await load(cacheKey, () => fetcherRef.current())
          : await fetcherRef.current();
        if (id !== requestId.current) return;
        setData(result);
        setError(null);
      } catch (err) {
        if (id !== requestId.current) return;
        // Keep showing old data if a background refresh fails.
        if (!entry) {
          setError(
            err instanceof Error ? err.message : "Something went wrong.",
          );
        }
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cacheKey, ...deps],
  );

  useEffect(() => {
    void run(false);
    return () => {
      requestId.current++;
    };
  }, [run]);

  const reload = useCallback(() => run(true), [run]);

  return { data, loading, error, reload };
}
