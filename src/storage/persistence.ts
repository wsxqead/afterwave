import { create } from 'zustand';
import { getActiveCharacter } from '@/features/characters';
import type { Memory } from '@/memory/types';
import { useChat } from '@/stores/chat';
import { useMemories } from '@/stores/memory';
import { readPersistedSettings, useSettings } from '@/stores/settings';
import { buildBackup, parseBackup, type BackupFile } from './backup';
import { DEFAULT_APP_SETTINGS, DEFAULT_PROFILE } from './serialize';
import { isPersistSuppressed, setSink, withoutPersist } from './writer';
import { UnsupportedSchemaError, type AppSettingsData, type LoadResult, type ProfileData, type Snapshot, type StorageDriver, type StorageKind, type StorageStats, type WriteOp } from './types';

/**
 * 영구 저장 런타임.
 * - idle → loading → ready | error. error에서는 아무 것도 쓰지 않는다(기존 데이터 보호). 사용자가 재시도하거나
 *   저장 없이(memory-only) 계속할 수 있으며, memory-only에서도 저장소에는 쓰지 않는다.
 * - 쓰기는 하나의 큐로 직렬화된다. 개별 쓰기 실패는 saveError로 알리고 메모리의 데이터는 그대로 둔다(needsResync).
 */
export type PersistenceStatus = 'idle' | 'loading' | 'ready' | 'error' | 'memory-only';

interface PersistenceState {
  status: PersistenceStatus;
  kind: StorageKind | null;
  /** 초기화(열기·읽기) 실패 사유 */
  initError: string | null;
  /** 가장 최근 저장 실패 사유. 성공적으로 다시 저장하면 사라진다. */
  saveError: string | null;
  /** 저장에 실패해 메모리와 저장소가 어긋났을 수 있음 → resync()로 현재 메모리 전체를 다시 저장 */
  needsResync: boolean;
  /** 지원하지 않는 새 버전의 데이터라 재시도해도 소용없는 경우 */
  unsupportedVersion: boolean;
}

export const usePersistence = create<PersistenceState>(() => ({
  status: 'idle',
  kind: null,
  initError: null,
  saveError: null,
  needsResync: false,
  unsupportedVersion: false,
}));

const set = usePersistence.setState;
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

let driver: StorageDriver | null = null;
let queue: Promise<unknown> = Promise.resolve();
let unsubscribeSettings: (() => void) | null = null;

/** 쓰기 작업을 순서대로 실행한다. 앞선 작업이 실패해도 다음 작업은 실행된다. */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

/** 저장소에 반영된 것으로 알고 있는 설정 JSON. 같은 값이면 다시 쓰지 않는다. */
let settingsJson = '';
let settingsWriteQueued = false;
const currentSettingsJson = () => JSON.stringify(readPersistedSettings());

function onSettingsChanged() {
  const json = currentSettingsJson();
  if (isPersistSuppressed()) {
    settingsJson = json; // 저장소에서 읽었거나 별도로 저장한 값
    return;
  }
  if (json === settingsJson || settingsWriteQueued) return;
  settingsWriteQueued = true;
  void enqueue(async () => {
    settingsWriteQueued = false;
    const { profile, settings } = readPersistedSettings(); // 큐에서 실행되는 시점의 최신 값(연속 입력은 한 번으로 합쳐진다)
    const written = JSON.stringify({ profile, settings });
    await driver!.apply([{ t: 'profile', value: profile }, { t: 'settings', value: settings }]);
    settingsJson = written;
  }).then(onSaved, onSaveFailed);
}

function onSaved() {
  if (!usePersistence.getState().needsResync) set({ saveError: null });
}
function onSaveFailed(e: unknown) {
  set({ saveError: errMsg(e), needsResync: true });
}

function sink(ops: WriteOp[]) {
  void enqueue(() => driver!.apply(ops)).then(onSaved, onSaveFailed);
}

/** 저장된 값이 손상·구버전이어도 앱이 멈추지 않도록 값 단위로 보정한다(저장소 데이터는 건드리지 않는다). */
export function sanitizeLoaded(r: LoadResult): { profile: ProfileData; settings: AppSettingsData } {
  const s = r.settings;
  const settings: AppSettingsData = {
    defaultMode: s?.defaultMode === 'visual' ? 'visual' : DEFAULT_APP_SETTINGS.defaultMode,
    themeMode: s?.themeMode === 'light' || s?.themeMode === 'dark' || s?.themeMode === 'system' ? s.themeMode : DEFAULT_APP_SETTINGS.themeMode,
    featuredId: s?.featuredId && getActiveCharacter(s.featuredId) ? s.featuredId : null,
    devDiagnostics: s?.devDiagnostics === true,
    memoryAutoSave: s?.memoryAutoSave !== false, // v1 데이터에는 없으므로 기본값(켜짐)
  };
  const nickname = typeof r.profile?.nickname === 'string' ? r.profile.nickname : DEFAULT_PROFILE.nickname;
  return { profile: { nickname }, settings };
}

function applyToMemory(snapshot: Snapshot) {
  withoutPersist(() => {
    useSettings.getState().loadSettings(snapshot.profile, snapshot.settings);
    useChat.getState().loadData(snapshot.conversations, snapshot.messages);
    useMemories.getState().loadMemories(snapshot.memories);
  });
}

export function readSnapshot(): Snapshot {
  const { conversations, messages } = useChat.getState();
  const list = Object.values(conversations).sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  return { ...readPersistedSettings(), conversations: list, messages, memories: useMemories.getState().memories };
}

/** 앱 시작 시 한 번 호출. 실패하면 status = 'error' (재시도 가능). */
export async function initPersistence(makeDriver: () => StorageDriver): Promise<void> {
  const st = usePersistence.getState().status;
  if (st === 'loading' || st === 'ready') return;
  set({ status: 'loading', initError: null, unsupportedVersion: false });
  let d: StorageDriver | null = null;
  try {
    d = makeDriver();
    await d.open();
    const loaded = await d.load();
    const { profile, settings } = sanitizeLoaded(loaded);
    driver = d;
    applyToMemory({ profile, settings, conversations: loaded.conversations, messages: loaded.messages, memories: loaded.memories });
    settingsJson = currentSettingsJson();
    unsubscribeSettings?.();
    unsubscribeSettings = useSettings.subscribe(onSettingsChanged);
    setSink(sink); // 읽기가 끝난 뒤에야 쓰기를 연다
    set({ status: 'ready', kind: d.kind, saveError: null, needsResync: false });
    // 브라우저가 저장 공간을 임의로 비우지 않도록 요청한다(웹, 실패해도 무시)
    void (globalThis as { navigator?: { storage?: { persist?: () => Promise<boolean> } } }).navigator?.storage?.persist?.().catch(() => undefined);
  } catch (e) {
    await d?.close().catch(() => undefined);
    driver = null;
    setSink(null);
    set({ status: 'error', initError: errMsg(e), unsupportedVersion: e instanceof UnsupportedSchemaError });
  }
}

/** 초기화 오류 후 저장 없이 계속한다. 이 상태에서는 저장소에 아무 것도 쓰지 않는다. */
export function continueWithoutStorage() {
  if (usePersistence.getState().status !== 'error') return;
  setSink(null);
  driver = null;
  set({ status: 'memory-only', kind: null });
}

/** 테스트용 초기화 */
export async function shutdownPersistence() {
  unsubscribeSettings?.();
  unsubscribeSettings = null;
  setSink(null);
  await queue;
  await driver?.close().catch(() => undefined);
  driver = null;
  settingsWriteQueued = false;
  set({ status: 'idle', kind: null, initError: null, saveError: null, needsResync: false, unsupportedVersion: false });
}

/** 지금까지 요청된 저장이 모두 끝날 때까지 기다린다 */
export const flushWrites = () => queue.then(() => undefined);

const memoryOnly = () => usePersistence.getState().status !== 'ready' || !driver;

/** 저장소에 직접 쓰고, 성공한 뒤에만 resolve한다. 실패하면 throw(메모리는 바꾸지 않은 상태). */
async function commit<T>(task: (d: StorageDriver) => Promise<T>): Promise<void> {
  if (memoryOnly()) return;
  await enqueue(() => task(driver!));
}

/** 저장 실패 후 현재 메모리 전체를 저장소에 다시 기록한다. */
export async function resync(): Promise<void> {
  await commit((d) => d.replaceAll(readSnapshot()));
  settingsJson = currentSettingsJson();
  set({ saveError: null, needsResync: false });
}

export async function getStorageStats(): Promise<StorageStats> {
  const mem = readSnapshot();
  const base: StorageStats = {
    conversations: mem.conversations.length,
    direct: mem.conversations.filter((c) => c.kind === 'direct').length,
    group: mem.conversations.filter((c) => c.kind === 'group').length,
    messages: Object.values(mem.messages).reduce((n, l) => n + l.length, 0),
    memories: mem.memories.length,
    usedBytes: null,
    quotaBytes: null,
  };
  if (memoryOnly()) return base;
  await flushWrites();
  const s = await driver!.stats();
  return s;
}

/** 개별 대화방 삭제: 저장소에서 먼저 지우고 성공하면 화면에서 제거한다. */
export async function deleteConversationNow(id: string): Promise<void> {
  await commit((d) => d.apply([{ t: 'deleteConversation', id }]));
  withoutPersist(() => useChat.getState().deleteConversation(id)); // 기억 화면 쪽 반영(lifecycle)은 chat 스토어가 함께 한다
}

/** 모든 대화 기록 삭제(프로필·설정 유지) */
export async function clearConversationsNow(): Promise<void> {
  await commit((d) => d.apply([{ t: 'clearConversations' }]));
  withoutPersist(() => useChat.getState().clearAll());
}

/** 전체 데이터 초기화(대화·프로필·설정) */
export async function resetAllNow(): Promise<void> {
  await commit((d) => d.clearAll());
  applyToMemory({ profile: { ...DEFAULT_PROFILE }, settings: { ...DEFAULT_APP_SETTINGS }, conversations: [], messages: {}, memories: [] });
  set({ saveError: null, needsResync: false });
}

export const createBackupData = (): BackupFile => buildBackup(readSnapshot());

export type RestoreResult = { ok: true; summary: { direct: number; group: number; messages: number; memories: number } } | { ok: false; error: string };

/**
 * 백업 복원(현재 데이터를 교체). 전체 검증을 통과한 경우에만 저장소를 원자적으로 교체하고,
 * 저장소 교체가 성공한 뒤에만 화면 상태를 바꾼다. 어느 단계에서 실패해도 기존 데이터는 그대로다.
 */
export async function restoreBackupNow(text: string): Promise<RestoreResult> {
  const parsed = parseBackup(text);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  // v1 백업(기억 정보 없음)이면 현재 기억을 유지하되, 사라질 대화방·메시지를 가리키는 기억은 정리한다
  const memories = parsed.snapshot.memories ?? keepMemoriesFor(parsed.snapshot.conversations.map((c) => c.id), new Set(Object.values(parsed.snapshot.messages).flat().map((m) => m.id)));
  const snapshot: Snapshot = { ...parsed.snapshot, memories };
  try {
    await commit((d) => d.replaceAll(snapshot));
  } catch (e) {
    return { ok: false, error: `저장 중 오류가 발생해 복원하지 않았어요. 기존 데이터는 그대로예요. (${errMsg(e)})` };
  }
  applyToMemory(snapshot);
  set({ saveError: null, needsResync: false });
  return { ok: true, summary: { ...parsed.summary, memories: memories.length } };
}

/** v1 백업을 복원할 때 현재 기억 중 남길 것: 대화방 범위 기억은 새 대화방에 없으면 버리고, 원본 참조는 사라진 것만 정리 */
function keepMemoriesFor(conversationIds: readonly string[], messageIds: ReadonlySet<string>): Memory[] {
  const ids = new Set(conversationIds);
  const out: Memory[] = [];
  for (const m of useMemories.getState().memories) {
    if (m.scope === 'conversation' && !(m.conversationId && ids.has(m.conversationId))) continue;
    const lost = (m.sourceConversationId && !ids.has(m.sourceConversationId)) || (m.sourceMessageId && !messageIds.has(m.sourceMessageId));
    out.push(lost ? { ...m, sourceMessageId: undefined, sourceConversationId: undefined, sourceDeleted: true } : m);
  }
  return out;
}

/** 기억 관리 화면의 직접 등록·수정(저장 성공 후 화면 반영) */
export async function saveMemoryNow(memory: Memory): Promise<void> {
  await commit((d) => d.apply([{ t: 'putMemory', memory }]));
  const list = useMemories.getState().memories;
  withoutPersist(() => useMemories.getState().loadMemories(list.some((m) => m.id === memory.id) ? list.map((m) => (m.id === memory.id ? memory : m)) : [...list, memory]));
}

/** 기억 삭제(선택/범위별). 저장 성공 후 화면에서 지운다. */
export async function deleteMemoriesNow(ids: readonly string[]): Promise<void> {
  if (!ids.length) return;
  await commit((d) => d.apply([{ t: 'deleteMemories', ids: [...ids] }]));
  const del = new Set(ids);
  withoutPersist(() => useMemories.getState().loadMemories(useMemories.getState().memories.filter((m) => !del.has(m.id))));
}

