import { useCallback, useEffect, useRef, useState } from "react";

import { explain } from "../chain/errors";

const CHANGED = "honest-till:changed";

/** Tells every screen on this page that the ledger changed, so they reload at once. */
export const announceChange = () => dispatchEvent(new Event(CHANGED));

export interface Live<T> {
  data: T | undefined;
  error: string | null;
}

/** Loads something now, again every few seconds, and whenever a change is announced. */
export function useLive<T>(load: () => Promise<T>, key: string, seconds = 6): Live<T> {
  const [state, setState] = useState<Live<T> & { key: string }>({
    key,
    data: undefined,
    error: null,
  });
  const latest = useRef(load);
  latest.current = load;

  useEffect(() => {
    let stopped = false;
    let newest = 0;
    const refresh = async () => {
      if (document.hidden) return;
      const turn = ++newest;
      const isCurrent = () => !stopped && turn === newest;
      try {
        const data = await latest.current();
        if (isCurrent()) setState({ key, data, error: null });
      } catch (error) {
        if (isCurrent()) {
          setState((old) => ({
            key,
            data: old.key === key ? old.data : undefined,
            error: explain(error),
          }));
        }
      }
    };
    void refresh();
    const timer = setInterval(refresh, seconds * 1000);
    addEventListener(CHANGED, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stopped = true;
      clearInterval(timer);
      removeEventListener(CHANGED, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [key, seconds]);

  return state.key === key ? state : { data: undefined, error: null };
}

/** Runs one thing at a time, and keeps its error readable. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      announceChange();
    } catch (cause) {
      setError(explain(cause));
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}
