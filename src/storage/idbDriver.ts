import type { ChatMessage, Conversation } from '@/types';
import type { Memory } from '@/memory/types';
import { toStoredConversation, toStoredMemory, toStoredMessage } from './serialize';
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
/** IndexedDB 구조 버전. 스토어를 추가할 때만 올린다(v2: memories). 앱 데이터 버전(SCHEMA_VERSION)과는 별개다. */
const DB_VERSION = 2;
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
      if (!db.objectStoreNames.contains('memories')) {
        const mem = db.createObjectStore('memories', { keyPath: 'id' });
        mem.createIndex('byScope', ['scope', 'characterId']);
        mem.createIndex('byConversation', 'conversationId');
      }
    };
    // 이전 버전을 연 다른 탭이 있으면 업그레이드가 막힌다 → 무한 대기 대신 안내 오류
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error ?? new Error('IndexedDB를 열 수 없습니다.'));
      open.onblocked = () => reject(new Error('다른 탭이나 창에서 이전 버전의 Afterwave가 열려 있어 데이터를 업그레이드할 수 없어요. 다른 탭을 닫고 다시 시도해 주세요.'));
    });
    db.onversionchange = () => db.close();
    try {
      const rec = (await req(db.transaction('kv').objectStore('kv').get('schemaVersion'))) as { value: number } | undefined;
      const found = rec?.value ?? 0;
      if (!Number.isInteger(found) || found < 0) throw new Error('저장된 데이터 버전을 읽을 수 없습니다.');
      if (found > SCHEMA_VERSION) throw new UnsupportedSchemaError(found);
      if (found < SCHEMA_VERSION) {
        // v1→v2는 onupgradeneeded가 memories 스토어를 만든 것으로 충분하다(데이터 변환 없음). 이후 버전은 여기서 단계별로 변환한다.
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
    const tx = this.d.transaction(['kv', 'conversations', 'messages', 'memories'], 'readonly');
    const [profile, settings, convs, msgs, mems] = await Promise.all([
      req(tx.objectStore('kv').get('profile')) as Promise<{ value: ProfileData } | undefined>,
      req(tx.objectStore('kv').get('settings')) as Promise<{ value: AppSettingsData } | undefined>,
      req(tx.objectStore('conversations').getAll()) as Promise<Conversation[]>,
      req(tx.objectStore('messages').index('byConv').getAll()) as Promise<StoredMessage[]>,
      req(tx.objectStore('memories').getAll()) as Promise<Memory[]>,
    ]);
    const conversations = convs.slice().sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    const messages: Record<string, ChatMessage[]> = {};
    for (const c of conversations) messages[c.id] = [];
    for (const { seq: _seq, ...m } of msgs) messages[m.conversationId]?.push(m);
    const memories = mems.slice().sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    return { profile: profile?.value ?? null, settings: settings?.value ?? null, conversations, messages, memories };
  }

  private run(tx: IDBTransaction, op: WriteOp): void {
    const kv = tx.objectStore('kv');
    const convs = tx.objectStore('conversations');
    const msgs = tx.objectStore('messages');
    const mems = tx.objectStore('memories');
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
        this.memoriesAfterDelete(mems, [op.id]);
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
        this.memoriesAfterDelete(mems, 'all');
        convs.clear();
        msgs.clear();
        return;
      case 'putMemory':
        mems.put(toStoredMemory(op.memory));
        return;
      case 'deleteMemories':
        for (const id of op.ids) mems.delete(id);
        return;
      case 'clearMemories':
        mems.clear();
        return;
    }
  }

  /** 대화방 삭제 시 기억 처리(memory/lifecycle.ts와 같은 규칙). 같은 트랜잭션 안에서 커서로 처리한다. */
  private memoriesAfterDelete(mems: IDBObjectStore, ids: readonly string[] | 'all'): void {
    mems.openCursor().onsuccess = (ev) => {
      const cur = (ev.target as IDBRequest<IDBCursorWithValue | null>).result;
      if (!cur) return;
      const m = cur.value as Memory;
      const hit = (cid: string | undefined) => !!cid && (ids === 'all' || ids.includes(cid));
      if (m.scope === 'conversation' && (ids === 'all' || hit(m.conversationId))) cur.delete();
      else if (hit(m.sourceConversationId) || (ids === 'all' && m.sourceMessageId)) {
        const { sourceMessageId: _a, sourceConversationId: _b, ...rest } = m;
        cur.update({ ...rest, sourceDeleted: true });
      }
      cur.continue();
    };
  }

  /** pre: 같은 트랜잭션에서 ops보다 먼저 실행할 동기 작업(replaceAll의 전체 비우기) */
  async apply(ops: WriteOp[], pre?: (tx: IDBTransaction) => void): Promise<void> {
    const tx = this.d.transaction(['kv', 'conversations', 'messages', 'memories'], 'readwrite');
    const finished = done(tx);
    try {
      pre?.(tx);
      for (const op of ops) this.run(tx, op);
    } catch (e) {
      tx.abort();
      await finished.catch(() => undefined);
      throw e;
    }
    await finished;
  }

  async replaceAll(s: Snapshot): Promise<void> {
    // 전체 교체는 대화방 삭제 규칙(기억 정리)을 거치지 않고 저장소를 그대로 비운 뒤 채운다(커서 정리가 새 기억을 건드리지 않도록)
    const ops: WriteOp[] = [{ t: 'profile', value: s.profile }, { t: 'settings', value: s.settings }];
    for (const c of s.conversations) {
      ops.push({ t: 'putConversation', conversation: c });
      (s.messages[c.id] ?? []).forEach((message, seq) => ops.push({ t: 'putMessage', message, seq }));
    }
    for (const memory of s.memories) ops.push({ t: 'putMemory', memory });
    await this.apply(ops, (tx) => {
      for (const name of ['conversations', 'messages', 'memories']) tx.objectStore(name).clear();
    });
  }

  async clearAll(): Promise<void> {
    const tx = this.d.transaction(['kv', 'conversations', 'messages', 'memories'], 'readwrite');
    const finished = done(tx);
    tx.objectStore('conversations').clear();
    tx.objectStore('messages').clear();
    tx.objectStore('memories').clear();
    const kv = tx.objectStore('kv');
    kv.delete('profile');
    kv.delete('settings');
    await finished;
  }

  async stats(): Promise<StorageStats> {
    const tx = this.d.transaction(['conversations', 'messages', 'memories'], 'readonly');
    const [convs, messages, memories] = await Promise.all([req(tx.objectStore('conversations').getAll()) as Promise<Conversation[]>, req(tx.objectStore('messages').count()), req(tx.objectStore('memories').count())]);
    const est = await this.env.estimate?.().catch(() => null);
    return {
      conversations: convs.length,
      direct: convs.filter((c) => c.kind === 'direct').length,
      group: convs.filter((c) => c.kind === 'group').length,
      messages,
      memories,
      usedBytes: est?.usage ?? null,
      quotaBytes: est?.quota ?? null,
    };
  }

  async close(): Promise<void> {
    this.db?.close();
    this.db = null;
  }
}
