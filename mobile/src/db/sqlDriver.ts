/**
 * Minimal async SQL surface the repository needs. Implemented by:
 *  - expoDriver.ts  (expo-sqlite, iOS/Android/web)
 *  - __tests__/helpers/nodeDriver.ts (node:sqlite, unit tests)
 */
export type SqlValue = string | number | null;

export interface SqlDriver {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  /** Runs `fn` atomically: commit on success, rollback on throw. */
  transaction(fn: () => Promise<void>): Promise<void>;
}
