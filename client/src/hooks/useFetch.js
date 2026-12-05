import { useState, useEffect, useCallback } from 'react';

/**
 * Fetch-on-mount with a manual reload. Keeps the previous data visible
 * while refreshing so lists don't flash empty between saves.
 */
export function useFetch(fn, deps = [], { skip = false } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const [tick, setTick] = useState(0);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fn();
      setData(result);
      return result;
    } catch (e) {
      setError(e.message || 'Could not load this section');
      return null;
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);

  useEffect(() => {
    if (skip) { setLoading(false); return; }
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, skip]);

  return { data, error, loading, reload: () => setTick((t) => t + 1), setData };
}
