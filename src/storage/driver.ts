import * as SQLite from 'expo-sqlite';
import { File, Paths } from 'expo-file-system';
import { SqlDriver, type SqlDb } from './sqlDriver';
import type { StorageDriver } from './types';

const DB_NAME = 'afterwave.db';

/** Android(네이티브): expo-sqlite. 웹은 driver.web.ts(IndexedDB)가 같은 인터페이스로 대신한다. */
export function createDriver(): StorageDriver {
  return new SqlDriver(async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    const adapter: SqlDb = {
      exec: (sql) => db.execAsync(sql),
      run: async (sql, params = []) => void (await db.runAsync(sql, params)),
      all: <T,>(sql: string, params: (string | number | null)[] = []) => db.getAllAsync<T>(sql, params),
      transaction: (fn) => db.withTransactionAsync(fn),
      close: () => db.closeAsync(),
      fileSize: async () => {
        try {
          const f = new File(Paths.document, 'SQLite', DB_NAME);
          return f.exists ? f.size : null;
        } catch {
          return null;
        }
      },
    };
    return adapter;
  });
}
