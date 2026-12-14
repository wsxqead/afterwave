import 'fake-indexeddb/auto';
import { DatabaseSync } from 'node:sqlite';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { afterConversationsDeleted } from '@/memory/lifecycle';
import type { Memory } from '@/memory/types';
import { buildBackup, parseBackup } from '@/storage/backup';
import { IdbDriver } from '@/storage/idbDriver';
import { MemoryDriver } from '@/storage/memoryDriver';
import { SqlDriver } from '@/storage/sqlDriver';
import { SCHEMA_VERSION, type Snapshot, type StorageDriver } from '@/storage/types';
import { nodeSqlDb } from './helpers/nodeSqlite';

const mem = (id: string, over: Partial<Memory> = {}): Memory => ({
  id, kind: 'like', subject: '커피', value: '커피', scope: 'character', characterId: 'aemeath', source: 'auto', confidence: 0.85, importance: 2, createdAt: 1, updatedAt: 1, ...over,
});
const conv = (id: string, over = {}) => ({ id, kind: 'direct' as const, title: id, participantIds: ['aemeath'], createdAt: 1, updatedAt: 1, ...over });
const msg = (id: string, conversationId: string) => ({ id, conversationId, role: 'user' as const, text: id, createdAt: 1, mock: false });

const makers: { name: string; make: () => () => StorageDriver }[] = [
  { name: 'MemoryDriver', make: () => { const d = new MemoryDriver(); return () => d; } },
  { name: 'IndexedDB', make: () => { const env = { factory: new IDBFactory(), keyRange: IDBKeyRange }; return () => new IdbDriver(env, 'm'); } },
  { name: 'SQLite', make: () => { const sql = nodeSqlDb(new DatabaseSync(':memory:')); return () => new SqlDriver(async () => sql); } },
];

describe.each(makers)('기억 저장 계약: $name', ({ make }) => {
  const open = async () => {
    const d = make()();
    await d.open();
    return d;
  };

  it('기억을 쓰고 읽고 수정하고 삭제한다(선택 필드 포함)', async () => {
    const d = await open();
    const rich = mem('m1', { category: 'drink', sourceMessageId: 'u1', sourceConversationId: 'direct-aemeath', lastUsedAt: 5, edited: true, date: { label: '내일', at: 100, month: 12, day: 15 }, previousValue: '차' });
    await d.apply([{ t: 'putConversation', conversation: conv('direct-aemeath') }, { t: 'putMessage', message: msg('u1', 'direct-aemeath'), seq: 0 }, { t: 'putMemory', memory: rich }, { t: 'putMemory', memory: mem('m2', { scope: 'user', characterId: undefined, kind: 'name', subject: '이름', value: '하늘' }) }]);
    let r = await d.load();
    expect(r.memories.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(r.memories[0]).toEqual(rich);
    await d.apply([{ t: 'putMemory', memory: { ...rich, value: '라떼', updatedAt: 9 } }]);
    r = await d.load();
    expect(r.memories.find((m) => m.id === 'm1')!.value).toBe('라떼');
    await d.apply([{ t: 'deleteMemories', ids: ['m1'] }]);
    expect((await d.load()).memories.map((m) => m.id)).toEqual(['m2']);
    expect((await d.stats()).memories).toBe(1);
  });

  it('대화방 삭제: 대화방 범위 기억은 삭제, 나머지는 유지하되 원본 참조 정리', async () => {
    const d = await open();
    await d.apply([
      { t: 'putConversation', conversation: conv('direct-aemeath') },
      { t: 'putConversation', conversation: conv('g1', { kind: 'group', participantIds: ['aemeath', 'lily'] }) },
      { t: 'putMessage', message: msg('u1', 'direct-aemeath'), seq: 0 },
      { t: 'putMemory', memory: mem('keep-char', { sourceMessageId: 'u1', sourceConversationId: 'direct-aemeath' }) },
      { t: 'putMemory', memory: mem('manual-user', { scope: 'user', characterId: undefined, source: 'manual' }) },
      { t: 'putMemory', memory: mem('grp', { scope: 'conversation', characterId: undefined, conversationId: 'g1', sourceConversationId: 'g1' }) },
    ]);
    await d.apply([{ t: 'deleteConversation', id: 'direct-aemeath' }]);
    let r = await d.load();
    expect(r.memories.map((m) => m.id).sort()).toEqual(['grp', 'keep-char', 'manual-user']);
    const kept = r.memories.find((m) => m.id === 'keep-char')!;
    expect(kept.sourceMessageId).toBeUndefined();
    expect(kept.sourceConversationId).toBeUndefined();
    expect(kept.sourceDeleted).toBe(true);
    await d.apply([{ t: 'deleteConversation', id: 'g1' }]);
    r = await d.load();
    expect(r.memories.map((m) => m.id).sort()).toEqual(['keep-char', 'manual-user']);
  });

  it('모든 대화 삭제는 공통·캐릭터 기억을 남기고 대화방 범위 기억만 지운다 / 전체 초기화는 모두 지운다', async () => {
    const d = await open();
    await d.apply([
      { t: 'putConversation', conversation: conv('g1', { kind: 'group', participantIds: ['aemeath', 'lily'] }) },
      { t: 'putMemory', memory: mem('a', { sourceMessageId: 'x', sourceConversationId: 'g1' }) },
      { t: 'putMemory', memory: mem('b', { scope: 'conversation', characterId: undefined, conversationId: 'g1' }) },
      { t: 'putMemory', memory: mem('c', { scope: 'user', characterId: undefined, source: 'manual' }) },
    ]);
    await d.apply([{ t: 'clearConversations' }]);
    const r = await d.load();
    expect(r.memories.map((m) => m.id).sort()).toEqual(['a', 'c']);
    expect(r.memories.find((m) => m.id === 'a')!.sourceDeleted).toBe(true);
    await d.clearAll();
    expect((await d.load()).memories).toEqual([]);
  });

  it('replaceAll은 기억도 통째로 교체하고 clearMemories는 기억만 지운다', async () => {
    const d = await open();
    await d.apply([{ t: 'putMemory', memory: mem('old') }]);
    const settings = { defaultMode: 'messenger' as const, themeMode: 'system' as const, featuredId: null, devDiagnostics: false, memoryAutoSave: true };
    const snap: Snapshot = { profile: { nickname: 'x' }, settings, conversations: [conv('direct-aemeath'), conv('g1', { kind: 'group', participantIds: ['aemeath', 'lily'] })], messages: { 'direct-aemeath': [msg('u1', 'direct-aemeath')] }, memories: [mem('new', { sourceMessageId: 'u1', sourceConversationId: 'direct-aemeath' }), mem('grp', { scope: 'conversation', characterId: undefined, conversationId: 'g1' })] };
    await d.replaceAll(snap);
    const loaded = (await d.load()).memories;
    expect(loaded.map((m) => m.id).sort()).toEqual(['grp', 'new']);
    expect(loaded.find((m) => m.id === 'new')).toMatchObject({ sourceMessageId: 'u1', sourceConversationId: 'direct-aemeath' }); // 복원이 새 기억의 원본 연결을 지우지 않는다
    await d.apply([{ t: 'clearMemories' }]);
    expect((await d.load()).memories).toEqual([]);
    expect((await d.load()).conversations).toHaveLength(2);
  });

  it('쓰기 도중 실패하면 같은 묶음의 기억 쓰기도 취소된다', async () => {
    const d = await open();
    if (d.kind === 'memory') return; // 대역은 원자성을 흉내 내지 않는다
    await expect(d.apply([{ t: 'putMemory', memory: mem('x') }, { t: 'putMemory', memory: null as never }])).rejects.toBeDefined();
    expect((await d.load()).memories).toEqual([]);
  });
});

describe('기억 생명주기(순수 규칙)는 드라이버와 같다', () => {
  it('afterConversationsDeleted', () => {
    const list = [mem('a', { sourceMessageId: 'm', sourceConversationId: 'c1' }), mem('b', { scope: 'conversation', characterId: undefined, conversationId: 'c1' }), mem('c', { sourceConversationId: 'c2', sourceMessageId: 'n' })];
    const out = afterConversationsDeleted(list, ['c1']);
    expect(out.map((m) => m.id)).toEqual(['a', 'c']);
    expect(out[0]!.sourceDeleted).toBe(true);
    expect(out[1]!.sourceMessageId).toBe('n');
    expect(afterConversationsDeleted(list, 'all').map((m) => m.id)).toEqual(['a', 'c']);
  });
});

describe('스키마 v1 → v2 마이그레이션(Phase 3 저장 데이터 보존)', () => {
  const V1 = `
CREATE TABLE kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
CREATE TABLE conversations (id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, settings TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE conversation_participants (conversation_id TEXT NOT NULL, position INTEGER NOT NULL, character_id TEXT NOT NULL, PRIMARY KEY (conversation_id, position));
CREATE TABLE messages (id TEXT PRIMARY KEY NOT NULL, conversation_id TEXT NOT NULL, seq INTEGER NOT NULL, role TEXT NOT NULL, character_id TEXT, text TEXT NOT NULL, emotion TEXT, created_at INTEGER NOT NULL, mock INTEGER NOT NULL, pattern_id TEXT);
CREATE INDEX idx_messages_conv ON messages (conversation_id, seq);
INSERT INTO kv VALUES ('schemaVersion', '1');
INSERT INTO kv VALUES ('profile', '{"nickname":"하늘"}');
INSERT INTO kv VALUES ('settings', '{"defaultMode":"visual","themeMode":"dark","featuredId":"lily","devDiagnostics":false}');
INSERT INTO conversations VALUES ('direct-aemeath', 'direct', '에이메스', NULL, 1, 2);
INSERT INTO conversation_participants VALUES ('direct-aemeath', 0, 'aemeath');
INSERT INTO messages VALUES ('m1', 'direct-aemeath', 0, 'user', NULL, '안녕', NULL, 1, 0, NULL);
INSERT INTO messages VALUES ('m2', 'direct-aemeath', 1, 'character', 'aemeath', '안녕하세요', 'smile', 2, 0, 'aemeath.greeting.002');`;

  it('SQLite: v1 데이터가 그대로 남고 memories 테이블이 생긴다', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(V1);
    const d = new SqlDriver(async () => nodeSqlDb(db));
    await d.open();
    const r = await d.load();
    expect(r.profile).toEqual({ nickname: '하늘' });
    expect(r.settings!.themeMode).toBe('dark'); // memoryAutoSave는 없지만 값은 그대로(기본값 보정은 persistence에서)
    expect(r.messages['direct-aemeath']!.map((m) => m.text)).toEqual(['안녕', '안녕하세요']);
    expect(r.memories).toEqual([]);
    await d.apply([{ t: 'putMemory', memory: mem('m') }]);
    expect((await d.load()).memories).toHaveLength(1);
    expect(db.prepare("SELECT value FROM kv WHERE key = 'schemaVersion'").all()).toEqual([{ value: String(SCHEMA_VERSION) }]);
  });

  it('SQLite: 마이그레이션이 도중에 실패하면 v1 상태가 그대로 유지된다', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(V1);
    const base = nodeSqlDb(db);
    const failing = { ...base, exec: async (sql: string) => (sql.includes('memories') ? Promise.reject(new Error('디스크 오류')) : base.exec(sql)) };
    await expect(new SqlDriver(async () => failing).open()).rejects.toThrow('디스크 오류');
    expect(db.prepare("SELECT value FROM kv WHERE key = 'schemaVersion'").all()).toEqual([{ value: '1' }]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM messages').all()).toEqual([{ n: 2 }]);
    const d = new SqlDriver(async () => base); // 이후 정상 재시도는 성공한다
    await d.open();
    expect((await d.load()).messages['direct-aemeath']).toHaveLength(2);
  });

  it('IndexedDB: 구조 버전 1 저장소가 2로 올라가며 데이터가 보존된다', async () => {
    const factory = new IDBFactory();
    const raw = await new Promise<IDBDatabase>((res) => {
      const r = factory.open('mig', 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        db.createObjectStore('kv', { keyPath: 'key' });
        db.createObjectStore('conversations', { keyPath: 'id' });
        db.createObjectStore('messages', { keyPath: 'id' }).createIndex('byConv', ['conversationId', 'seq']);
      };
      r.onsuccess = () => res(r.result);
    });
    const tx = raw.transaction(['kv', 'conversations', 'messages'], 'readwrite');
    tx.objectStore('kv').put({ key: 'schemaVersion', value: 1 });
    tx.objectStore('kv').put({ key: 'profile', value: { nickname: '하늘' } });
    tx.objectStore('conversations').put(conv('direct-aemeath'));
    tx.objectStore('messages').put({ ...msg('m1', 'direct-aemeath'), seq: 0 });
    await new Promise((res) => (tx.oncomplete = res));
    raw.close();
    const d = new IdbDriver({ factory, keyRange: IDBKeyRange }, 'mig');
    await d.open();
    const r = await d.load();
    expect(r.profile).toEqual({ nickname: '하늘' });
    expect(r.messages['direct-aemeath']).toHaveLength(1);
    expect(r.memories).toEqual([]);
    await d.apply([{ t: 'putMemory', memory: mem('m') }]);
    expect((await d.load()).memories).toHaveLength(1);
  });
});

describe('백업 v2 / v1 호환', () => {
  const settings = { defaultMode: 'messenger' as const, themeMode: 'system' as const, featuredId: null, devDiagnostics: false, memoryAutoSave: true };
  const snap: Snapshot = {
    profile: { nickname: 'n' }, settings, conversations: [conv('direct-aemeath')], messages: { 'direct-aemeath': [msg('u1', 'direct-aemeath')] },
    memories: [mem('m1', { sourceMessageId: 'u1', sourceConversationId: 'direct-aemeath' }), mem('m2', { scope: 'user', characterId: undefined, source: 'manual', kind: 'note', subject: '메모', value: '보리' })],
  };
  const text = (mutate?: (b: Record<string, unknown>) => void) => {
    const b = JSON.parse(JSON.stringify(buildBackup(snap))) as Record<string, unknown>;
    mutate?.(b);
    return JSON.stringify(b);
  };

  it('v2 백업은 기억을 포함하고 다시 읽으면 같다', () => {
    const r = parseBackup(text());
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.snapshot.memories).toEqual(snap.memories);
      expect(r.summary.memories).toBe(2);
    }
  });

  it('Phase 3(v1) 백업은 기억 없이 복원 가능하다(memories=null → 현재 기억 유지)', () => {
    const r = parseBackup(text((b) => { b.schemaVersion = 1; delete b.memories; delete (b.settings as Record<string, unknown>).memoryAutoSave; }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.snapshot.memories).toBeNull();
      expect(r.snapshot.settings.memoryAutoSave).toBe(true);
    }
  });

  it.each<[string, (b: Record<string, unknown>) => void]>([
    ['v2인데 memories 없음', (b) => delete b.memories],
    ['잘못된 종류', (b) => ((b.memories as Record<string, unknown>[])[0]!.kind = 'secret')],
    ['잘못된 범위', (b) => ((b.memories as Record<string, unknown>[])[0]!.scope = 'public')],
    ['없는 원본 메시지', (b) => ((b.memories as Record<string, unknown>[])[0]!.sourceMessageId = 'ghost')],
    ['없는 원본 대화방', (b) => ((b.memories as Record<string, unknown>[])[0]!.sourceConversationId = 'ghost')],
    ['사용할 수 없는 캐릭터', (b) => ((b.memories as Record<string, unknown>[])[0]!.characterId = 'iuno')],
    ['캐릭터 범위인데 캐릭터 없음', (b) => delete (b.memories as Record<string, unknown>[])[0]!.characterId],
    ['대화방 범위인데 대화방 없음', (b) => ((b.memories as Record<string, unknown>[])[0] as Record<string, unknown>).scope = 'conversation'],
    ['id 중복', (b) => ((b.memories as Record<string, unknown>[])[1]!.id = 'm1')],
    ['확신도 범위 밖', (b) => ((b.memories as Record<string, unknown>[])[0]!.confidence = 2)],
    ['값이 비어 있음', (b) => ((b.memories as Record<string, unknown>[])[0]!.value = '')],
    ['날짜 형식 오류', (b) => ((b.memories as Record<string, unknown>[])[0]!.date = { label: 3 })],
    ['기억 자동 저장 값 오류', (b) => ((b.settings as Record<string, unknown>).memoryAutoSave = 'yes')],
  ])('잘못된 기억 데이터는 백업 전체를 거부한다: %s', (_n, mutate) => {
    expect(parseBackup(text(mutate)).ok).toBe(false);
  });
});
