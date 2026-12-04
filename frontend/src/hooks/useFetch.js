import { useCallback, useEffect, useRef, useState } from "react";
import { apiErrorMessage } from "../utils/errors";

/**
 * Run an async loader and track loading / error / data.
 * `deps` controls when it re-runs. Call `reload()` to refetch manually.
 */
export default function useFetch(loader, deps = [], { enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");
  const seq = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    if (!enabled) return;
    const id = ++seq.current;
    setLoading(true);
    setError("");
    try {
      const result = await loader();
      if (id === seq.current) setData(result);
    } catch (e) {
      if (id === seq.current) setError(apiErrorMessage(e));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [enabled, ...deps]);

  useEffect(() => { run(); }, [run]);

  return { data, setData, loading, error, reload: run };
}
