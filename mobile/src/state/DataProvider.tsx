/**
 * Owns the database lifecycle and a "data version" counter. Any mutation calls
 * refresh(); every useQuery re-runs when the version changes. Simple, explicit,
 * no global store library needed at this size.
 */
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { openExpoDriver } from '../db/expoDriver';
import { migrate } from '../db/migrations';
import { Repository } from '../db/repository';

interface DataContextValue {
  repo: Repository;
  version: number;
  refresh: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const [repo, setRepo] = useState<Repository | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const driver = await openExpoDriver();
      await migrate(driver);
      if (!cancelled) setRepo(new Repository({ driver, newId: () => Crypto.randomUUID() }));
    })().catch((e: unknown) => setError(e instanceof Error ? e : new Error(String(e))));
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  if (error) throw error;
  if (!repo) return <>{fallback ?? null}</>;
  return <DataContext.Provider value={{ repo, version, refresh }}>{children}</DataContext.Provider>;
}

function useDataContext(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useRepo must be used inside <DataProvider>');
  return ctx;
}

export function useRepo(): Repository {
  return useDataContext().repo;
}

/** Run a mutation, then notify all queries to reload. */
export function useMutate() {
  const { repo, refresh } = useDataContext();
  return useCallback(
    async <T,>(fn: (repo: Repository) => Promise<T>): Promise<T> => {
      try {
        return await fn(repo);
      } finally {
        refresh();
      }
    },
    [repo, refresh],
  );
}

export function useRefresh(): () => void {
  return useDataContext().refresh;
}

export interface QueryState<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
}

/** Re-runs `fn` whenever `deps` change or any mutation calls refresh(). */
export function useQuery<T>(fn: (repo: Repository) => Promise<T>, deps: unknown[]): QueryState<T> {
  const { repo, version } = useDataContext();
  const [state, setState] = useState<QueryState<T>>({ data: undefined, loading: true, error: null });
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    let active = true;
    fnRef
      .current(repo)
      .then((data) => active && setState({ data, loading: false, error: null }))
      .catch((e: unknown) => active && setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e : new Error(String(e)) })));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, version, ...deps]);

  return state;
}
