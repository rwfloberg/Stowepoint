/** SqlDriver over Node's built-in SQLite, so repository tests run the real SQL. */
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../../src/db/migrations';
import { Repository } from '../../src/db/repository';
import type { SqlDriver, SqlValue } from '../../src/db/sqlDriver';

export function nodeDriver(): SqlDriver {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  let depth = 0;
  return {
    exec: async (sql) => {
      db.exec(sql);
    },
    run: async (sql, params: SqlValue[] = []) => {
      const r = db.prepare(sql).run(...params);
      return { changes: Number(r.changes) };
    },
    all: async <T,>(sql: string, params: SqlValue[] = []) => db.prepare(sql).all(...params) as T[],
    first: async <T,>(sql: string, params: SqlValue[] = []) => (db.prepare(sql).get(...params) as T | undefined) ?? null,
    transaction: async (fn) => {
      if (depth > 0) return fn();
      depth++;
      db.exec('BEGIN');
      try {
        await fn();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      } finally {
        depth--;
      }
    },
  };
}

/** A migrated repository with a controllable clock. */
export async function testRepo(start = Date.parse('2026-12-01T12:00:00Z')) {
  const driver = nodeDriver();
  await migrate(driver);
  let now = start;
  const repo = new Repository({ driver, newId: () => randomUUID(), now: () => new Date(now).toISOString() });
  return {
    repo,
    driver,
    advance: (ms: number) => {
      now += ms;
    },
    nowMs: () => now,
  };
}
