import type { ChatMessage, Conversation } from '@/types';
import { toStoredConversation, toStoredMessage } from './serialize';
import {
  SCHEMA_VERSION,
  UnsupportedSchemaError,
  type AppSettingsData,
  type LoadResult,
  type ProfileData,
  type Snapshot,
  type StorageDriver,
  type StorageStats,
  type WriteOp,
} from './types';

/**
 * 웹 저장소(IndexedDB). expo-sqlite의 웹 지원은 알파 단계이고 WASM·SharedArrayBuffer(COOP/COEP 헤더)가 필요해
 * 정적 배포·개발 서버 모두에서 불안정하므로, 웹에서는 IndexedDB를 쓰고 같은 StorageDriver 인터페이스 뒤에 둔다.
 *
 * 스토어: kv(key) · conversations(id) · messages(id, 인덱스 byConv = [conversationId, seq])
 * 스키마 버전은 kv 'schemaVersion'에도 기록한다(IndexedDB 자체 버전은 스토어 구조 변경용으로 1을 쓴다).
 */
const DB_VERSION = 1;
type StoredMessage = ChatMessage & { seq: number };

const req = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB 요청 실패'));
  });

const done = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB 트랜잭션 실패'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB 트랜잭션 취소'));
  });

export interface IdbEnv {
  factory: IDBFactory;
  keyRange: typeof IDBKeyRange;
  /** 사용량 추정(브라우저 StorageManager). 없으면 null */
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
}

export class IdbDriver implements StorageDriver {
  readonly kind = 'indexeddb' as const;
  private db: IDBDatabase | null = null;

  constructor(
    private readonly env: IdbEnv,
    private readonly name = 'afterwave',
  ) {}

  private get d(): IDBDatabase {
    if (!this.db) throw new Error('저장소가 열려 있지 않습니다.');
    return this.db;
  }

  async open(): Promise<void> {
    const open = this.env.factory.open(this.name, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('conversations')) db.createObjectStore('conversations', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('messages')) {
        const ms = db.createObjectStore('messages', { keyPath: 'id' });
        ms.createIndex('byConv', ['conversationId', 'seq']);
      }
    };
    open.onblocked = () => undefined;
    const db = await req(open);
    db.onversionchange = () => db.close();
    try {
      const rec = (await req(db.transaction('kv').objectStore('kv').get('schemaVersion'))) as { value: number } | undefined;
      const found = rec?.value ?? 0;
      if (!Number.isInteger(found) || found < 0) throw new Error('저장된 데이터 버전을 읽을 수 없습니다.');
      if (found > SCHEMA_VERSION) throw new UnsupportedSchemaError(found);
      if (found < SCHEMA_VERSION) {
        // 현재는 v1뿐이므로 버전 기록만 한다. 이후 버전은 여기서 단계별로 데이터를 변환한다(하나의 트랜잭션).
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put({ key: 'schemaVersion', value: SCHEMA_VERSION });
        await done(tx);
      }
    } catch (e) {
      db.close();
      throw e;
    }
    this.db = db;
  }

  async load(): Promise<LoadResult> {
    const tx = this.d.transaction(['kv', 'conversations', 'messages'], 'readonly');
    const [profile, settings, convs, msgs] = await Promise.all([
      req(tx.objectStore('kv').get('profile')) as Promise<{ value: ProfileData } | undefined>,
      req(tx.objectStore('kv').get('settings')) as Promise<{ value: AppSettingsData } | undefined>,
      req(tx.objectStore('conversations').getAll()) as Promise<Conversation[]>,
      req(tx.objectStore('messages').index('byConv').getAll()) as Promise<StoredMessage[]>,
    ]);
    const conversations = convs.slice().sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    const messages: Record<string, ChatMessage[]> = {};
    for (const c of conversations) messages[c.id] = [];
    for (const { seq: _seq, ...m } of msgs) messages[m.conversationId]?.push(m);
    return { profile: profile?.value ?? null, settings: settings?.value ?? null, conversations, messages };
  }

  private run(tx: IDBTransaction, op: WriteOp): void {
    const kv = tx.objectStore('kv');
    const convs = tx.objectStore('conversations');
    const msgs = tx.objectStore('messages');
    switch (op.t) {
      case 'profile':
        kv.put({ key: 'profile', value: op.value });
        return;
      case 'settings':
        kv.put({ key: 'settings', value: op.value });
        return;
      case 'putConversation':
        convs.put(toStoredConversation(op.conversation));
        return;
      case 'deleteConversation':
        convs.delete(op.id);
        msgs.index('byConv').openKeyCursor(this.env.keyRange.bound([op.id, -Infinity], [op.id, Infinity])).onsuccess = (ev) => {
          const cur = (ev.target as IDBRequest<IDBCursor | null>).result;
          if (!cur) return;
          msgs.delete(cur.primaryKey);
          cur.continue();
        };
        return;
      case 'putMessage':
        msgs.put({ ...toStoredMessage(op.message), seq: op.seq } satisfies StoredMessage);
        return;
      case 'deleteMessages':
        for (const id of op.ids) msgs.delete(id);
        return;
      case 'clearConversations':
        convs.clear();
        msgs.clear();
        return;
    }
  }

  async apply(ops: WriteOp[]): Promise<void> {
    const tx = this.d.transaction(['kv', 'conversations', 'messages'], 'readwrite');
    const finished = done(tx);
    try {
      for (const op of ops) this.run(tx, op);
    } catch (e) {
      tx.abort();
      await finished.catch(() => undefined);
      throw e;
    }
    await finished;
  }

  async replaceAll(s: Snapshot): Promise<void> {
    const ops: WriteOp[] = [{ t: 'clearConversations' }, { t: 'profile', value: s.profile }, { t: 'settings', value: s.settings }];
    for (const c of s.conversations) {
      ops.push({ t: 'putConversation', conversation: c });
      (s.messages[c.id] ?? []).forEach((message, seq) => ops.push({ t: 'putMessage', message, seq }));
    }
    await this.apply(ops);
  }

  async clearAll(): Promise<void> {
    const tx = this.d.transaction(['kv', 'conversations', 'messages'], 'readwrite');
    const finished = done(tx);
    tx.objectStore('conversations').clear();
    tx.objectStore('messages').clear();
    const kv = tx.objectStore('kv');
    kv.delete('profile');
    kv.delete('settings');
    await finished;
  }

  async stats(): Promise<StorageStats> {
    const tx = this.d.transaction(['conversations', 'messages'], 'readonly');
    const [convs, messages] = await Promise.all([req(tx.objectStore('conversations').getAll()) as Promise<Conversation[]>, req(tx.objectStore('messages').count())]);
    const est = await this.env.estimate?.().catch(() => null);
    return {
      conversations: convs.length,
      direct: convs.filter((c) => c.kind === 'direct').length,
      group: convs.filter((c) => c.kind === 'group').length,
      messages,
      usedBytes: est?.usage ?? null,
      quotaBytes: est?.quota ?? null,
    };
  }

  async close(): Promise<void> {
    this.db?.close();
    this.db = null;
  }
}
