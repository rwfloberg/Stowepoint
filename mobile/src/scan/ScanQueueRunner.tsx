/** Headless component: drains the offline scan queue on launch, on foreground and every 30 s. */
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useRefresh, useRepo } from '../state/DataProvider';
import { drainQueue } from './queue';
import { queueDeps } from './service';

const INTERVAL_MS = 30_000;

export function ScanQueueRunner() {
  const repo = useRepo();
  const refresh = useRefresh();
  const running = useRef(false);

  useEffect(() => {
    const run = async () => {
      if (running.current) return;
      running.current = true;
      try {
        const outcomes = await drainQueue(queueDeps(repo));
        if (outcomes.length) refresh();
      } catch {
        // a failed drain is retried on the next tick
      } finally {
        running.current = false;
      }
    };
    void run();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void run());
    const timer = setInterval(run, INTERVAL_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [repo, refresh]);

  return null;
}
