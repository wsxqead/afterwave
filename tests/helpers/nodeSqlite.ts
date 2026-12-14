import { DatabaseSync } from 'node:sqlite';
import type { SqlDb } from '@/storage/sqlDriver';

/** node:sqlite를 SqlDb 인터페이스로 감싼다(Android의 expo-sqlite와 같은 SQL을 Node에서 검증하기 위함). */
export function nodeSqlDb(db: DatabaseSync): SqlDb {
  return {
    exec: async (sql) => void db.exec(sql),
    run: async (sql, params = []) => void db.prepare(sql).run(...params),
    all: async <T,>(sql: string, params: (string | number | null)[] = []) => db.prepare(sql).all(...params) as T[],
    transaction: async (fn) => {
      db.exec('BEGIN');
      try {
        await fn();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    close: async () => undefined, // 같은 DB 핸들을 재사용해 "앱 재시작"을 흉내 내기 위해 닫지 않는다
  };
}
