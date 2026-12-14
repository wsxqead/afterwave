import { IdbDriver } from './idbDriver';
import type { StorageDriver } from './types';

/** 웹: IndexedDB. 브라우저가 지원하지 않으면(또는 차단되면) open()이 실패하고 앱은 오류 화면을 보여준다. */
export function createDriver(): StorageDriver {
  const env = {
    factory: indexedDB,
    keyRange: IDBKeyRange,
    estimate: () => navigator.storage.estimate(),
  };
  return new IdbDriver(env);
}
