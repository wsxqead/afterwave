import 'fake-indexeddb/auto';
import { DatabaseSync } from 'node:sqlite';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { IdbDriver } from '@/storage/idbDriver';
import { MemoryDriver } from '@/storage/memoryDriver';
import { SqlDriver } from '@/storage/sqlDriver';
import { SCHEMA_VERSION, UnsupportedSchemaError, type StorageDriver } from '@/storage/types';
import type { ChatMessage, Conversation } from '@/types';
import { nodeSqlDb } from './helpers/nodeSqlite';

const conv = (id: string, over: Partial<Conversation> = {}): Conversation => ({
  id,
  kind: 'direct',
  title: id,
  participantIds: ['aemeath'],
  createdAt: 1000,
  updatedAt: 1000,
  ...over,
});
const msg = (id: string, conversationId: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  conversationId,
  role: 'user',
  text: `text ${id}`,
  createdAt: 1,
  mock: false,
  ...over,
});

/** 같은 저장소를 "앱 재시작"처럼 다시 여는 팩토리 */
interface Harness {
  name: string;
  make: () => { open: () => StorageDriver; corruptVersion: (v: number) => Promise<void> };
}

const harnesses: Harness[] = [
  {
    name: 'IndexedDB',
    make: () => {
      const factory = new IDBFactory();
      const env = { factory, keyRange: IDBKeyRange };
      return {
        open: () => new IdbDriver(env, 't'),
        corruptVersion: async (v) => {
          const raw = await new Promise<IDBDatabase>((res) => {
            const r = factory.open('t');
            r.onsuccess = () => res(r.result);
          });
          const tx = raw.transaction('kv', 'readwrite');
          tx.objectStore('kv').put({ key: 'schemaVersion', value: v });
          await new Promise((res) => (tx.oncomplete = res));
          raw.close();
        },
      };
    },
  },
  {
    name: 'SQLite',
    make: () => {
      const db = new DatabaseSync(':memory:');
      const sql = nodeSqlDb(db);
      return {
        open: () => new SqlDriver(async () => sql),
        corruptVersion: async (v) => void (await sql.run("INSERT OR REPLACE INTO kv (key, value) VALUES ('schemaVersion', ?)", [String(v)])),
      };
    },
  },
];

describe.each(harnesses)('StorageDriver 계약: $name', ({ make }) => {
  const fresh = async () => {
    const h = make();
    const d = h.open();
    await d.open();
    return { h, d };
  };

  it('빈 저장소는 profile/settings가 null이고 대화가 없다', async () => {
    const { d } = await fresh();
    const r = await d.load();
    expect(r).toEqual({ profile: null, settings: null, conversations: [], messages: {}, memories: [] });
  });

  it('쓴 데이터가 다시 열어도 같은 순서로 복원된다(발화자·감정·시각·패턴)', async () => {
    const { h, d } = await fresh();
    const settings = { defaultMode: 'visual' as const, themeMode: 'dark' as const, featuredId: 'lily', devDiagnostics: true, memoryAutoSave: true };
    await d.apply([
      { t: 'profile', value: { nickname: '하늘' } },
      { t: 'settings', value: settings },
      { t: 'putConversation', conversation: conv('direct-aemeath', { settings: { viewMode: 'visual' } }) },
      { t: 'putConversation', conversation: conv('g1', { kind: 'group', participantIds: ['aemeath', 'lily', 'hsin'], createdAt: 2000 }) },
      { t: 'putMessage', seq: 1, message: msg('b', 'direct-aemeath', { role: 'character', characterId: 'aemeath', emotion: 'happy', patternId: 'p.1', mock: true, createdAt: 5 }) },
      { t: 'putMessage', seq: 0, message: msg('a', 'direct-aemeath', { createdAt: 5 }) }, // 같은 시각이어도 seq 순서
      { t: 'putMessage', seq: 0, message: msg('c', 'g1', { characterId: 'lily' }) },
    ]);
    await d.close();
    const d2 = h.open();
    await d2.open();
    const r = await d2.load();
    expect(r.profile).toEqual({ nickname: '하늘' });
    expect(r.settings).toEqual(settings);
    expect(r.conversations.map((c) => c.id)).toEqual(['direct-aemeath', 'g1']);
    expect(r.conversations[0]!.settings).toEqual({ viewMode: 'visual' });
    expect(r.conversations[1]!.participantIds).toEqual(['aemeath', 'lily', 'hsin']);
    expect(r.messages['direct-aemeath']!.map((m) => m.id)).toEqual(['a', 'b']);
    expect(r.messages['direct-aemeath']![1]).toEqual({
      id: 'b', conversationId: 'direct-aemeath', role: 'character', characterId: 'aemeath', text: 'text b', emotion: 'happy', createdAt: 5, mock: true, patternId: 'p.1',
    });
    expect(r.messages['g1']![0]!.characterId).toBe('lily');
    const st = await d2.stats();
    expect(st).toMatchObject({ conversations: 2, direct: 1, group: 1, messages: 3 });
  });

  it('debug 진단 정보는 저장하지 않는다', async () => {
    const { d } = await fresh();
    await d.apply([
      { t: 'putConversation', conversation: conv('direct-aemeath') },
      { t: 'putMessage', seq: 0, message: { ...msg('a', 'direct-aemeath'), debug: { huge: 'x' } as never } },
    ]);
    expect((await d.load()).messages['direct-aemeath']![0]).not.toHaveProperty('debug');
  });

  it('대화방 삭제는 그 메시지만 지우고, 메시지 삭제·같은 id 덮어쓰기가 동작한다', async () => {
    const { d } = await fresh();
    await d.apply([
      { t: 'putConversation', conversation: conv('c1') },
      { t: 'putConversation', conversation: conv('c2', { createdAt: 2000 }) },
      ...['a', 'b', 'c'].map((id, i) => ({ t: 'putMessage' as const, seq: i, message: msg(`1${id}`, 'c1') })),
      { t: 'putMessage', seq: 0, message: msg('2a', 'c2') },
    ]);
    await d.apply([{ t: 'deleteMessages', ids: ['1b', '1c'] }, { t: 'putMessage', seq: 0, message: msg('1a', 'c1', { text: '수정' }) }]);
    let r = await d.load();
    expect(r.messages['c1']!.map((m) => m.text)).toEqual(['수정']);
    await d.apply([{ t: 'deleteConversation', id: 'c1' }]);
    r = await d.load();
    expect(r.conversations.map((c) => c.id)).toEqual(['c2']);
    expect((await d.stats()).messages).toBe(1);
  });

  it('모든 대화 삭제는 프로필·설정을 유지하고, clearAll은 모두 지운다', async () => {
    const { d } = await fresh();
    await d.apply([
      { t: 'profile', value: { nickname: 'n' } },
      { t: 'settings', value: { defaultMode: 'messenger', themeMode: 'light', featuredId: null, devDiagnostics: false, memoryAutoSave: true } },
      { t: 'putConversation', conversation: conv('c1') },
      { t: 'putMessage', seq: 0, message: msg('m', 'c1') },
    ]);
    await d.apply([{ t: 'clearConversations' }]);
    let r = await d.load();
    expect(r.conversations).toEqual([]);
    expect(r.profile?.nickname).toBe('n');
    expect(r.settings?.themeMode).toBe('light');
    expect((await d.stats()).messages).toBe(0);
    await d.clearAll();
    r = await d.load();
    expect(r).toEqual({ profile: null, settings: null, conversations: [], messages: {}, memories: [] });
  });

  it('쓰기 도중 실패하면 같은 묶음의 앞선 쓰기도 취소된다(원자성)', async () => {
    const { d } = await fresh();
    await expect(
      d.apply([{ t: 'putConversation', conversation: conv('c1') }, { t: 'putMessage', seq: 0, message: null as never }]),
    ).rejects.toBeDefined();
    expect((await d.load()).conversations).toEqual([]);
  });

  it('replaceAll은 기존 데이터를 통째로 교체하고, 실패하면 기존 데이터를 유지한다', async () => {
    const { d } = await fresh();
    await d.apply([{ t: 'putConversation', conversation: conv('old') }, { t: 'putMessage', seq: 0, message: msg('o', 'old') }]);
    const settings = { defaultMode: 'messenger' as const, themeMode: 'system' as const, featuredId: null, devDiagnostics: false, memoryAutoSave: true };
    await d.replaceAll({ profile: { nickname: 'x' }, settings, conversations: [conv('new')], messages: { new: [msg('n1', 'new'), msg('n2', 'new')] }, memories: [] });
    let r = await d.load();
    expect(r.conversations.map((c) => c.id)).toEqual(['new']);
    expect(r.messages['new']!.map((m) => m.id)).toEqual(['n1', 'n2']);
    await expect(
      d.replaceAll({ profile: { nickname: 'y' }, settings, conversations: [conv('bad')], messages: { bad: [null as never] }, memories: [] }),
    ).rejects.toBeDefined();
    r = await d.load();
    expect(r.conversations.map((c) => c.id)).toEqual(['new']);
    expect(r.profile?.nickname).toBe('x');
  });

  it('더 새로운 스키마 버전의 저장소는 데이터를 건드리지 않고 열기를 거부한다', async () => {
    const { h, d } = await fresh();
    await d.apply([{ t: 'putConversation', conversation: conv('keep') }]);
    await d.close();
    await h.corruptVersion(SCHEMA_VERSION + 1);
    const d2 = h.open();
    await expect(d2.open()).rejects.toBeInstanceOf(UnsupportedSchemaError);
    await h.corruptVersion(SCHEMA_VERSION); // 되돌리면 데이터가 그대로 있다
    const d3 = h.open();
    await d3.open();
    expect((await d3.load()).conversations.map((c) => c.id)).toEqual(['keep']);
  });

  it('대량 메시지(20,000개) 저장·복원 성능', async () => {
    const { h, d } = await fresh();
    const N = 20000;
    const ops = [{ t: 'putConversation' as const, conversation: conv('big') }];
    const t0 = performance.now();
    for (let start = 0; start < N; start += 500) {
      const batch = [...(start === 0 ? ops : [])];
      for (let i = start; i < start + 500; i++)
        batch.push({ t: 'putMessage', seq: i, message: msg(`m${i}`, 'big', { text: `대화 내용 ${i} `.repeat(4), role: i % 2 ? 'character' : 'user', characterId: i % 2 ? 'aemeath' : undefined }) } as never);
      await d.apply(batch);
    }
    const tWrite = performance.now() - t0;
    await d.close();
    const d2 = h.open();
    const t1 = performance.now();
    await d2.open();
    const r = await d2.load();
    const tLoad = performance.now() - t1;
    expect(r.messages['big']).toHaveLength(N);
    expect(r.messages['big']![0]!.id).toBe('m0');
    expect(r.messages['big']![N - 1]!.id).toBe(`m${N - 1}`);
    expect((await d2.stats()).messages).toBe(N);
    console.log(`[perf:${h.open().kind}] ${N}개 쓰기 ${tWrite.toFixed(0)}ms, 열기+읽기 ${tLoad.toFixed(0)}ms`);
    expect(tLoad).toBeLessThan(10000);
  }, 60000);
});

describe('MemoryDriver(테스트 대역)', () => {
  it('오류 주입', async () => {
    const m = new MemoryDriver();
    m.failOn.open = new Error('x');
    await expect(m.open()).rejects.toThrow('x');
  });
});
