import { useCallback, useEffect, useState } from "react";

import { getApiErrorMessage } from "../../../shared/api/axios";

// Same API as before ({ data, loading, error, setData }) plus reload().
export function useAsyncData<T>(
  load: () => Promise<T>,
  dependencies: unknown[],
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    load()
      .then((value) => {
        if (active) setData(value);
      })
      .catch((reason: unknown) => {
        if (active) setError(getApiErrorMessage(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // load is intentionally omitted; callers provide stable dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencies, reloadKey]);

  const reload = useCallback(() => setReloadKey((value) => value + 1), []);

  return { data, loading, error, setData, reload };
}
