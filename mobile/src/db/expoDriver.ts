import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import type { SqlDriver } from './sqlDriver';

/** expo-sqlite implementation of SqlDriver (iOS, Android and web/wasm). */
export async function openExpoDriver(name = 'stowpoint.db'): Promise<SqlDriver> {
  const db = await SQLite.openDatabaseAsync(name);
  if (Platform.OS !== 'web') await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params = []) => {
      const result = await db.runAsync(sql, params);
      return { changes: result.changes };
    },
    all: (sql, params = []) => db.getAllAsync(sql, params),
    first: (sql, params = []) => db.getFirstAsync(sql, params),
    transaction: (fn) => db.withTransactionAsync(fn),
  };
}
