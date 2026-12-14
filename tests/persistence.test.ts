import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildBackup, parseBackup } from '@/storage/backup';
import { MemoryDriver } from '@/storage/memoryDriver';
import {
  clearConversationsNow,
  continueWithoutStorage,
  createBackupData,
  deleteConversationNow,
  flushWrites,
  initPersistence,
  readSnapshot,
  resetAllNow,
  restoreBackupNow,
  resync,
  shutdownPersistence,
  usePersistence,
} from '@/storage/persistence';
import { UnsupportedSchemaError } from '@/storage/types';
import { useChat } from '@/stores/chat';
import { useSettings } from '@/stores/settings';

const boot = async (d = new MemoryDriver()) => {
  await initPersistence(() => d);
  return d;
};
/** "앱 재시작": 메모리 상태를 비우고 같은 저장소에서 다시 읽는다 */
const restart = async (d: MemoryDriver) => {
  await flushWrites();
  await shutdownPersistence();
  useChat.setState({ conversations: {}, messages: {}, typing: {} });
  useSettings.setState({ nickname: '여행자', defaultMode: 'messenger', themeMode: 'system', featuredId: null, devDiagnostics: false, memoryAutoSave: true });
  await initPersistence(() => d);
};

describe('영구 저장 런타임', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(async () => {
    await shutdownPersistence();
    vi.useRealTimers();
    useChat.getState().loadData([], {});
  });

  it('빈 저장소로 시작하면 ready이고 기본값을 유지하며, 저장소에는 아무 것도 쓰지 않는다', async () => {
    const d = await boot();
    expect(usePersistence.getState().status).toBe('ready');
    expect(useSettings.getState().nickname).toBe('여행자');
    await flushWrites();
    expect(d.applied).toBe(0);
  });

  it('메시지 송수신·대화방 생성이 재시작 후 복원된다', async () => {
    const d = await boot();
    const direct = useChat.getState().ensureDirect('aemeath')!;
    const group = useChat.getState().createGroup('모임', ['aemeath', 'lily'])!;
    useChat.getState().send(direct, '피곤해');
    vi.advanceTimersByTime(5000);
    const before = useChat.getState().messages[direct]!;
    expect(before.length).toBeGreaterThanOrEqual(2);
    await restart(d);
    const s = useChat.getState();
    expect(Object.keys(s.conversations).sort()).toEqual([direct, group].sort());
    expect(s.messages[direct]!.map((m) => [m.role, m.characterId, m.text, m.emotion, m.createdAt, m.patternId])).toEqual(
      before.map((m) => [m.role, m.characterId, m.text, m.emotion, m.createdAt, m.patternId]),
    );
    expect(s.conversations[group]!.participantIds).toEqual(['aemeath', 'lily']);
  });

  it('프로필·설정·대표 캐릭터·대화방 설정이 재시작 후 복원된다', async () => {
    const d = await boot();
    const st = useSettings.getState();
    st.setNickname('하늘');
    st.setThemeMode('dark');
    st.setDefaultMode('visual');
    st.setFeaturedId('lily');
    st.setDevDiagnostics(true);
    const id = useChat.getState().ensureDirect('hsin')!;
    useChat.getState().setConversationViewMode(id, 'visual');
    await restart(d);
    const r = useSettings.getState();
    expect([r.nickname, r.themeMode, r.defaultMode, r.featuredId, r.devDiagnostics]).toEqual(['하늘', 'dark', 'visual', 'lily', true]);
    expect(useChat.getState().conversations[id]!.settings?.viewMode).toBe('visual');
  });

  it('닉네임을 연속 입력해도 마지막 값이 저장된다(쓰기는 합쳐진다)', async () => {
    const d = await boot();
    for (const n of ['ㅎ', '하', '하늘']) useSettings.getState().setNickname(n);
    await flushWrites();
    expect(d.profile).toEqual({ nickname: '하늘' });
    expect(d.applied).toBeLessThanOrEqual(4);
  });

  it('응답 중단: 확정되지 않은 응답은 저장되지 않는다', async () => {
    const d = await boot();
    const id = useChat.getState().ensureDirect('aemeath')!;
    useChat.getState().send(id, '피곤해');
    useChat.getState().stop(id);
    vi.advanceTimersByTime(5000);
    await restart(d);
    expect(useChat.getState().messages[id]!.map((m) => m.role)).toEqual(['user']);
  });

  it('응답 재생성: 이전 응답은 저장소에서도 지워지고 새 응답으로 교체된다', async () => {
    const d = await boot();
    const id = useChat.getState().ensureDirect('aemeath')!;
    useChat.getState().send(id, '피곤해');
    vi.advanceTimersByTime(5000);
    const first = useChat.getState().messages[id]![1]!;
    useChat.getState().regenerate(id);
    vi.advanceTimersByTime(5000);
    const second = useChat.getState().messages[id]![1]!;
    expect(second.id).not.toBe(first.id);
    await restart(d);
    const msgs = useChat.getState().messages[id]!;
    expect(msgs).toHaveLength(2);
    expect(msgs[1]!.text).toBe(second.text);
  });

  it('재시작 후에도 마지막 사용자 메시지로 응답을 재생성할 수 있다', async () => {
    const d = await boot();
    const id = useChat.getState().ensureDirect('aemeath')!;
    useChat.getState().send(id, '피곤해');
    vi.advanceTimersByTime(5000);
    await restart(d);
    useChat.getState().regenerate(id);
    vi.advanceTimersByTime(5000);
    expect(useChat.getState().messages[id]).toHaveLength(2);
  });

  it('개별 대화방 삭제 / 모든 대화 삭제(프로필·설정 유지) / 전체 초기화', async () => {
    const d = await boot();
    useSettings.getState().setNickname('하늘');
    useSettings.getState().setThemeMode('dark');
    const a = useChat.getState().ensureDirect('aemeath')!;
    const b = useChat.getState().ensureDirect('lily')!;
    useChat.getState().send(a, '안녕');
    useChat.getState().send(b, '안녕');
    await flushWrites();
    await deleteConversationNow(a);
    await restart(d);
    expect(Object.keys(useChat.getState().conversations)).toEqual([b]);
    expect(useChat.getState().messages[a]).toBeUndefined();

    await clearConversationsNow();
    await restart(d);
    expect(Object.keys(useChat.getState().conversations)).toEqual([]);
    expect(useSettings.getState().nickname).toBe('하늘');
    expect(useSettings.getState().themeMode).toBe('dark');

    await resetAllNow();
    await restart(d);
    expect(useSettings.getState().nickname).toBe('여행자');
    expect(useSettings.getState().themeMode).toBe('system');
    expect(d.profile).toBeNull();
  });

  it('초기화 실패는 "데이터 없음"과 구분되고, 아무 것도 쓰거나 지우지 않는다', async () => {
    const d = new MemoryDriver();
    await boot(d);
    useSettings.getState().setNickname('하늘');
    await restart(d);
    expect(useSettings.getState().nickname).toBe('하늘');
    await shutdownPersistence();
    useSettings.setState({ nickname: '여행자' });
    const before = d.applied;
    d.failOn.load = new Error('읽기 실패');
    await boot(d);
    expect(usePersistence.getState().status).toBe('error');
    expect(usePersistence.getState().initError).toContain('읽기 실패');
    // 실패 상태에서 설정을 바꿔도(화면이 막혀 있지만) 저장소는 건드리지 않는다
    useSettings.getState().setNickname('덮어쓰기?');
    await flushWrites();
    expect(d.applied).toBe(before);
    expect(d.profile).toEqual({ nickname: '하늘' });
    // 재시도하면 복구된다
    d.failOn.load = undefined;
    await boot(d);
    expect(usePersistence.getState().status).toBe('ready');
    expect(useSettings.getState().nickname).toBe('하늘');
  });

  it('더 새로운 버전의 저장 데이터는 unsupportedVersion으로 표시하고 건드리지 않는다', async () => {
    const d = new MemoryDriver();
    d.storedVersion = 99;
    await boot(d);
    expect(usePersistence.getState()).toMatchObject({ status: 'error', unsupportedVersion: true });
    expect(new UnsupportedSchemaError(99).message).toContain('99');
  });

  it('저장 없이 계속하기(memory-only)에서는 저장소에 쓰지 않는다', async () => {
    const d = new MemoryDriver();
    d.failOn.open = new Error('차단됨');
    await boot(d);
    continueWithoutStorage();
    expect(usePersistence.getState().status).toBe('memory-only');
    const id = useChat.getState().ensureDirect('aemeath')!;
    useChat.getState().send(id, '안녕');
    useSettings.getState().setNickname('x');
    await flushWrites();
    expect(d.applied).toBe(0);
    await clearConversationsNow(); // 메모리 전용에서도 화면 동작은 유지
    expect(Object.keys(useChat.getState().conversations)).toEqual([]);
  });

  it('저장 쓰기 실패: 메모리 데이터는 유지, saveError 표시, 다시 저장하면 복구', async () => {
    const d = await boot();
    d.failOn.apply = new Error('디스크 가득');
    const id = useChat.getState().ensureDirect('aemeath')!;
    useChat.getState().send(id, '안녕');
    await flushWrites();
    expect(usePersistence.getState()).toMatchObject({ saveError: '디스크 가득', needsResync: true });
    expect(useChat.getState().messages[id]).toHaveLength(1); // 화면 데이터는 그대로
    d.failOn.apply = undefined;
    await resync();
    expect(usePersistence.getState()).toMatchObject({ saveError: null, needsResync: false });
    await restart(d);
    expect(useChat.getState().messages[id]).toHaveLength(1);
  });

  it('삭제 저장이 실패하면 화면에서도 지우지 않는다', async () => {
    const d = await boot();
    const id = useChat.getState().ensureDirect('aemeath')!;
    await flushWrites();
    d.failOn.apply = new Error('실패');
    await expect(deleteConversationNow(id)).rejects.toThrow('실패');
    expect(useChat.getState().conversations[id]).toBeDefined();
  });
});

describe('백업·복원', () => {
  afterEach(async () => {
    await shutdownPersistence();
    useChat.getState().loadData([], {});
  });

  const populated = async () => {
    const d = await boot();
    useSettings.getState().setNickname('하늘');
    useSettings.getState().setThemeMode('dark');
    useSettings.getState().setFeaturedId('hsin');
    const a = useChat.getState().ensureDirect('aemeath')!;
    useChat.getState().loadData(
      Object.values(useChat.getState().conversations),
      { [a]: [
        { id: 'u1', conversationId: a, role: 'user', text: '안녕', createdAt: 1, mock: false },
        { id: 'c1', conversationId: a, role: 'character', characterId: 'aemeath', text: '왔구나', emotion: 'smile', createdAt: 2, mock: false, patternId: 'aemeath.greeting.001' },
      ] },
    );
    useChat.getState().createGroup('모임', ['aemeath', 'lily']);
    return d;
  };

  it('백업을 만들고 다시 읽으면 같은 스냅샷이 된다', async () => {
    await populated();
    const backup = createBackupData();
    expect(backup).toMatchObject({ format: 'afterwave-backup', schemaVersion: 2 });
    expect(JSON.stringify(backup)).not.toContain('debug');
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.snapshot).toEqual(readSnapshot());
  });

  it('복원: 백업 후 데이터를 바꿔도 복원하면 백업 시점으로 돌아가고 저장소에도 반영된다', async () => {
    const d = await populated();
    const text = JSON.stringify(createBackupData());
    const snap = readSnapshot();
    await resetAllNow();
    expect(useChat.getState().conversations).toEqual({});
    const r = await restoreBackupNow(text);
    expect(r).toMatchObject({ ok: true, summary: { direct: 1, group: 1, messages: 2 } });
    expect(readSnapshot()).toEqual(snap);
    await restart(d);
    expect(readSnapshot()).toEqual(snap);
    expect(useSettings.getState().themeMode).toBe('dark');
  });

  // 테스트에서 백업 JSON을 자유롭게 망가뜨리기 위한 느슨한 타입
  type Loose = ReturnType<typeof JSON.parse>;
  const mutate = (fn: (b: Loose) => void) => {
    const b: Loose = JSON.parse(JSON.stringify(createBackupData()));
    fn(b);
    return JSON.stringify(b);
  };

  it.each<[string, string | (() => string)]>([
    ['JSON이 아님', '이건 json이 아니다'],
    ['잘린 JSON', () => JSON.stringify(createBackupData()).slice(0, 80)],
    ['다른 종류의 JSON', '{"hello":1}'],
    ['배열', '[]'],
    ['새 버전', () => mutate((b) => (b.schemaVersion = 3))],
    ['버전 없음', () => mutate((b) => delete b.schemaVersion)],
    ['설정 값 오류', () => mutate((b) => (b.settings.themeMode = 'neon'))],
    ['없는 대표 캐릭터', () => mutate((b) => (b.settings.featuredId = 'nobody'))],
    ['비활성 캐릭터 참여', () => mutate((b) => (b.conversations[1].participantIds = ['aemeath', 'iuno']))],
    ['단체방 인원 부족', () => mutate((b) => (b.conversations[1].participantIds = ['aemeath']))],
    ['개인방 id 불일치', () => mutate((b) => (b.conversations[0].id = 'direct-lily'))],
    ['대화방 id 중복', () => mutate((b) => b.conversations.push({ ...b.conversations[0] }))],
    ['없는 대화방을 가리키는 메시지', () => mutate((b) => (b.messages[0].conversationId = 'ghost'))],
    ['메시지 id 중복', () => mutate((b) => (b.messages[1].id = b.messages[0].id))],
    ['잘못된 감정', () => mutate((b) => (b.messages[1].emotion = 'ecstatic'))],
    ['참여자가 아닌 발화자', () => mutate((b) => (b.messages[1].characterId = 'lily'))],
    ['캐릭터 메시지 발화자 없음', () => mutate((b) => delete b.messages[1].characterId)],
    ['시각 오류', () => mutate((b) => (b.messages[0].createdAt = 'yesterday'))],
    ['메시지 목록 없음', () => mutate((b) => delete b.messages)],
  ])('잘못된 백업은 거부하고 기존 데이터를 그대로 둔다: %s', async (_name, input) => {
    const d = await populated();
    await flushWrites();
    const before = JSON.stringify(readSnapshot());
    const applied = d.applied;
    const r = await restoreBackupNow(typeof input === 'function' ? input() : input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.length).toBeGreaterThan(3);
    expect(JSON.stringify(readSnapshot())).toBe(before);
    expect(d.applied).toBe(applied); // 저장소도 건드리지 않았다
  });

  it('복원 중 저장소 오류가 나면 기존 데이터를 유지한다', async () => {
    const d = await populated();
    const text = JSON.stringify(createBackupData());
    useSettings.getState().setNickname('다른 이름');
    await flushWrites();
    const before = JSON.stringify(readSnapshot());
    d.failOn.replaceAll = new Error('쓰기 실패');
    const r = await restoreBackupNow(text);
    expect(r.ok).toBe(false);
    expect(JSON.stringify(readSnapshot())).toBe(before);
  });

  it('buildBackup은 debug를 제외한다', () => {
    const b = buildBackup({
      profile: { nickname: 'n' },
      settings: { defaultMode: 'messenger', themeMode: 'system', featuredId: null, devDiagnostics: false, memoryAutoSave: true },
      conversations: [{ id: 'direct-aemeath', kind: 'direct', title: 't', participantIds: ['aemeath'], createdAt: 1, updatedAt: 1 }],
      messages: { 'direct-aemeath': [{ id: 'm', conversationId: 'direct-aemeath', role: 'user', text: 'x', createdAt: 1, mock: false, debug: { z: 1 } as never }] },
      memories: [],
    });
    expect(b.messages[0]).not.toHaveProperty('debug');
  });
});
