import { vi } from 'vitest';
import { appEngine, createOfflineEngine, CALL_NAMES, MEMORY_TEMPLATES, mockEngine, PATTERN_CONTENT } from '@/engines/dialogue';
import { visibleMemories } from '@/memory/policy';
import type { Memory, MemoryKind } from '@/memory/types';
import { flushWrites, initPersistence, shutdownPersistence } from '@/storage/persistence';
import { MemoryDriver } from '@/storage/memoryDriver';
import { setDialogueEngine, useChat } from '@/stores/chat';
import { useMemories } from '@/stores/memory';
import { useSettings } from '@/stores/settings';
import { seeded } from './chat';

export interface Expect {
  saved?: { kind: MemoryKind; valueIncludes?: string }[];
  notSaved?: boolean;
  forgotten?: { kind: MemoryKind; valueIncludes?: string }[];
  unchanged?: boolean;
  replyIncludesAny?: string[];
  replyExcludes?: string[];
  visibleTo?: { characterId: string; kind?: MemoryKind; valueIncludes?: string; present: boolean }[];
  judge?: string;
}
export interface ScenarioTurn {
  user: string;
  target?: string | null;
  room?: Room | null;
  advanceDays?: number;
  restart?: boolean;
  expect?: Expect;
}
export type Room = { kind: 'direct'; characterId: string } | { kind: 'group'; characterIds: string[] };
export interface Scenario {
  id: string;
  area: string;
  nowISO: string;
  room: Room;
  autoSave?: boolean;
  turns: ScenarioTurn[];
}

export interface TurnResult {
  index: number;
  user: string;
  roomId: string;
  replies: { speaker: string; text: string; patternId?: string; usedMemory: string[]; memNotes: string[] }[];
  created: Memory[];
  changed: { before: Memory; after: Memory }[];
  deleted: Memory[];
  memoriesAfter: Memory[];
  checks: { name: string; ok: boolean; detail?: string }[];
}

const core = (m: Memory) => JSON.stringify({ ...m, lastUsedAt: undefined });

/** 실제 스토어·엔진·저장소(메모리 대역) 경로로 시나리오를 실행한다. vitest 안에서만 호출한다. */
export async function runScenario(sc: Scenario, seed = 11): Promise<TurnResult[]> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(new Date(sc.nowISO));
  setDialogueEngine(createOfflineEngine({ content: PATTERN_CONTENT, fallback: mockEngine, rng: seeded(seed), callNames: CALL_NAMES, templates: MEMORY_TEMPLATES }));
  await shutdownPersistence();
  useChat.getState().loadData([], {});
  useMemories.getState().loadMemories([]);
  useSettings.setState({ nickname: '여행자', memoryAutoSave: sc.autoSave ?? true });
  const driver = new MemoryDriver();
  await initPersistence(() => driver);
  useSettings.setState({ memoryAutoSave: sc.autoSave ?? true });
  const rooms = new Map<string, string>();
  const roomId = (r: Room): string => {
    const key = r.kind === 'direct' ? `d:${r.characterId}` : `g:${r.characterIds.join(',')}`;
    if (!rooms.has(key)) rooms.set(key, r.kind === 'direct' ? useChat.getState().ensureDirect(r.characterId)! : useChat.getState().createGroup('모임', r.characterIds)!);
    return rooms.get(key)!;
  };
  const results: TurnResult[] = [];
  try {
    for (const [index, t] of sc.turns.entries()) {
      if (t.restart) {
        await flushWrites();
        await shutdownPersistence();
        useChat.getState().loadData([], {});
        useMemories.getState().loadMemories([]);
        await initPersistence(() => driver);
        rooms.clear();
        for (const c of Object.values(useChat.getState().conversations)) rooms.set(c.kind === 'direct' ? `d:${c.participantIds[0]}` : `g:${c.participantIds.join(',')}`, c.id);
      }
      if (t.advanceDays) vi.setSystemTime(Date.now() + t.advanceDays * 86_400_000);
      const id = roomId(t.room ?? sc.room);
      const before = new Map(useMemories.getState().memories.map((m) => [m.id, m]));
      const msgCountBefore = (useChat.getState().messages[id] ?? []).length;
      useChat.getState().send(id, t.user, t.target ?? null);
      vi.advanceTimersByTime(20_000);
      const msgs = (useChat.getState().messages[id] ?? []).slice(msgCountBefore + 1);
      const after = useMemories.getState().memories;
      const afterMap = new Map(after.map((m) => [m.id, m]));
      const created = after.filter((m) => !before.has(m.id));
      const deleted = [...before.values()].filter((m) => !afterMap.has(m.id));
      const changed = after.filter((m) => before.has(m.id) && core(before.get(m.id)!) !== core(m)).map((m) => ({ before: before.get(m.id)!, after: m }));
      const r: TurnResult = {
        index,
        user: t.user,
        roomId: id,
        replies: msgs.filter((m) => m.role === 'character').map((m) => ({ speaker: m.characterId ?? '', text: m.text, patternId: m.patternId, usedMemory: m.debug?.memory?.used ?? [], memNotes: m.debug?.memory?.notes ?? [] })),
        created,
        changed,
        deleted,
        memoriesAfter: after,
        checks: [],
      };
      if (t.expect) r.checks = check(r, t.expect);
      results.push(r);
    }
  } finally {
    await flushWrites();
    await shutdownPersistence();
    vi.useRealTimers();
  }
  return results;
}

const has = (m: Memory, kind?: MemoryKind, inc?: string) => (!kind || m.kind === kind) && (!inc || m.value.includes(inc) || m.subject.includes(inc));

export function check(r: TurnResult, e: Expect): TurnResult['checks'] {
  const out: TurnResult['checks'] = [];
  const touched = [...r.created, ...r.changed.map((c) => c.after)];
  for (const s of e.saved ?? []) out.push({ name: `saved:${s.kind}:${s.valueIncludes ?? ''}`, ok: touched.some((m) => has(m, s.kind, s.valueIncludes)) });
  if (e.notSaved) out.push({ name: 'notSaved', ok: !touched.length && !r.deleted.length, detail: touched.map((m) => `${m.kind}:${m.value}`).join(',') });
  for (const f of e.forgotten ?? []) out.push({ name: `forgotten:${f.kind}`, ok: r.deleted.some((m) => has(m, f.kind, f.valueIncludes)) });
  if (e.unchanged) out.push({ name: 'unchanged', ok: !touched.length && !r.deleted.length, detail: touched.map((m) => `${m.kind}:${m.value}`).join(',') });
  const text = r.replies.map((x) => x.text).join(' ');
  if (e.replyIncludesAny?.length) out.push({ name: 'replyIncludesAny', ok: e.replyIncludesAny.some((w) => text.includes(w)), detail: text.slice(0, 80) });
  if (e.replyExcludes?.length) out.push({ name: 'replyExcludes', ok: !e.replyExcludes.some((w) => text.includes(w)), detail: text.slice(0, 80) });
  for (const v of e.visibleTo ?? []) {
    const vis = visibleMemories(r.memoriesAfter, { speakerId: v.characterId, conversationId: `direct-${v.characterId}`, kind: 'direct' });
    const present = vis.some((m) => has(m, v.kind, v.valueIncludes));
    out.push({ name: `visibleTo:${v.characterId}:${v.kind ?? ''}:${v.valueIncludes ?? ''}`, ok: present === v.present, detail: `present=${present}` });
  }
  return out;
}

export { appEngine };
