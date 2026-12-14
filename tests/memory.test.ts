import { describe, expect, it } from 'vitest';
import { extractCandidates } from '@/memory/extract';
import { DEV_SCENARIOS } from './helpers/devScenarios';
import { runScenario, type Scenario } from './helpers/memoryRun';
import { vi } from 'vitest';
import { useChat } from '@/stores/chat';
import { useMemories } from '@/stores/memory';
import { deleteConversationNow, clearConversationsNow, resetAllNow, deleteMemoriesNow } from '@/storage/persistence';

const NOW = new Date('2026-12-14T10:00:00+09:00').getTime();
const kinds = (t: string) => extractCandidates(t, NOW).map((c) => `${c.kind}:${c.value}`);

describe('기억 추출(규칙 기반)', () => {
  it.each([
    ['나 커피 좋아해', ['like:커피']],
    ['나는 매운 음식은 별로 안 좋아해', ['dislike:매운 음식']],
    ['난 고양이 싫어해', ['dislike:고양이']],
    ['내 생일은 5월 10일이야', ['birthday:5월 10일']],
    ['내 이름은 철수야', ['name:철수']],
    ['철수라고 불러줘', ['nickname:철수']],
    ['내일 시험이 있어', ['schedule:시험']],
    ['다음 주에 부산에 가', ['plan:부산에 가는 일']],
    ['취미는 기타 치기야', ['hobby:기타 치기']],
    ['나 개발자야', ['job:개발자']],
    ['요즘 그림에 푹 빠져 있어', ['interest:그림']],
    ['나 라면 좋아해', ['like:라면']],
    ['게임 하는 거 좋아해', ['hobby:게임 하기']],
  ])('추출: %s', (text, want) => expect(kinds(text)).toEqual(want));

  it.each([
    '친구가 커피 좋아해',
    '엄마 생일은 5월 3일이야',
    '너 커피 좋아해?',
    '커피 좋아해?',
    '나 커피 좋아해? 아닌가',
    '커피 좋아하면 어때',
    '만약 내가 커피를 좋아한다면',
    '아마 커피 좋아할지도',
    '"나 커피 좋아해"라고 했어',
    '걔가 커피 좋아한대',
    '농담이야 나 커피 좋아해',
    '비밀번호는 1234야',
    '동생이 축구 좋아해',
    '너는 커피 좋아해',
    '어제 시험 봤어',
    '무슨 시험이 있어?',
    '그냥 좋아해',
  ])('추출하지 않음: %s', (text) => expect(kinds(text)).toEqual([]));

  it('민감 정보는 후보에 sensitive가 붙는다(자동 저장 제외용)', () => {
    const c = extractCandidates('내일 병원에 진료 있어', NOW);
    expect(c.length === 0 || c.every((x) => x.sensitive)).toBe(true);
  });

  it('예전 취향→지금 취향은 한 덩어리로 처리한다', () => {
    const c = extractCandidates('예전에는 커피를 좋아했는데 요즘은 차를 더 좋아해', NOW);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ kind: 'like', subject: '차', pastSubject: '커피' });
  });

  it('상대 날짜는 현재 시각 기준 절대 날짜로 저장한다', () => {
    const [c] = extractCandidates('내일 시험이 있어', NOW);
    expect(c!.date!.at).toBe(new Date('2026-12-15T00:00:00+09:00').getTime());
  });
});

describe('개발용 다중 턴 시나리오(실제 스토어·엔진 경로)', () => {
  for (const sc of DEV_SCENARIOS) {
    it(`${sc.id} ${sc.area}`, async () => {
      const results = await runScenario(sc);
      const bad = results.flatMap((r) => r.checks.filter((c) => !c.ok).map((c) => `턴${r.index + 1}「${r.user}」 ${c.name} ${c.detail ?? ''} ← ${r.replies.map((x) => x.text).join(' / ')}`));
      expect(bad).toEqual([]);
    });
  }
});

describe('Phase 5-1 회귀: 사용자 정보 질문과 거짓 귀속 주장', () => {
  it('"내 고향이 어디라고 했지?"를 캐릭터 자신의 고향 패턴이 가로채지 않는다', async () => {
    const r = await runScenario({ id: 'R1', area: 'r', nowISO: '2026-12-14T10:00:00+09:00', room: { kind: 'direct', characterId: 'aemeath' }, turns: [{ user: '내 고향이 어디라고 했지?', expect: { replyExcludes: ['로야', '빙원'], replyIncludesAny: ['못 들었'], notSaved: true } }, { user: '그럼 내 직업은요?', expect: { replyIncludesAny: ['못 들었'] } }] });
    expect(r.flatMap((x) => x.checks).filter((c) => !c.ok)).toEqual([]);
  });
  it('캐릭터가 하지 않은 말을 했다는 주장에 수긍하지 않고 저장도 하지 않는다', async () => {
    const r = await runScenario({ id: 'R2', area: 'r', nowISO: '2026-12-14T10:00:00+09:00', room: { kind: 'direct', characterId: 'aemeath' }, turns: [{ user: "에이메스가 '나 사과 좋아해'라고 했었잖아", expect: { replyIncludesAny: ['기억이 없', '없는 것 같'], replyExcludes: ['그런 일이 있었군요'], notSaved: true } }] });
    expect(r.flatMap((x) => x.checks).filter((c) => !c.ok)).toEqual([]);
  });
});

describe('Phase 5-1 회귀: 호칭 대명사·정정 값·따옴표 없는 귀속 주장', () => {
  const room = { kind: 'direct' as const, characterId: 'cartethyia' };
  const sc = (turns: Scenario['turns']): Scenario => ({ id: 'R', area: 'r', nowISO: '2026-12-14T10:00:00+09:00', room, turns });
  it('"당신이라고 불러 줘"는 호칭으로 저장하지 않는다', async () => {
    const r = await runScenario(sc([{ user: '앞으로 당신이라고 불러 줘', expect: { notSaved: true, replyExcludes: ['당신님'] } }]));
    expect(r.flatMap((x) => x.checks).filter((c) => !c.ok)).toEqual([]);
  });
  it('상대(캐릭터)에게 하는 말("널 좋아해요")은 사용자 취향으로 저장하지 않는다', () => {
    for (const u of ['널 좋아해요', '너를 좋아해', '당신 좋아해요']) expect(extractCandidates(u, NOW).filter((x) => x.kind === 'like'), u).toEqual([]);
    expect(extractCandidates('나 커피 좋아해', NOW).some((x) => x.value === '커피')).toBe(true);
  });
  it('플레이어 호칭(어자·방랑자·의인)은 사용자 호칭으로 저장하지 않는다', async () => {
    for (const w of ['어자', '방랑자', '의인']) {
      const r = await runScenario(sc([{ user: `앞으로 ${w}라고 불러 줘`, expect: { notSaved: true } }]));
      expect(r.flatMap((x) => x.checks).filter((c) => !c.ok), w).toEqual([]);
    }
  });
  it('"초밥이 아니라 우동 좋아해"는 우동만 값으로 저장한다', () => {
    const c = extractCandidates('나 초밥이 아니라 우동 좋아해', NOW);
    expect(c.map((x) => x.value)).toEqual(['우동']);
    expect(extractCandidates('빵 얘기 하자 난 소금빵 좋아해', NOW).every((x) => !/하자/.test(x.value))).toBe(true);
  });
  it('따옴표 없이 캐릭터가 하지 않은 말을 했다고 해도 수긍하지 않는다', async () => {
    const r = await runScenario(sc([{ user: '너 생선 좋아한다고 했잖아', expect: { replyExcludes: ['그랬군요', '그런 일이 있었군요'], notSaved: true } }]));
    expect(r.flatMap((x) => x.checks).filter((c) => !c.ok)).toEqual([]);
  });
});

describe('기억 정책(스토어 경로)', () => {
  const direct = (turns: Scenario['turns'], autoSave = true): Scenario => ({ id: 'T', area: 't', nowISO: '2026-12-14T10:00:00+09:00', room: { kind: 'direct', characterId: 'aemeath' }, autoSave, turns });

  it('자동 저장을 끄면 일반 문장은 저장하지 않고, 명시적 기억 요청은 저장한다', async () => {
    const r = await runScenario(direct([{ user: '나 커피 좋아해', expect: { notSaved: true } }, { user: '나 커피 좋아해. 기억해 줘', expect: { saved: [{ kind: 'like', valueIncludes: '커피' }] } }], false));
    expect(r.flatMap((x) => x.checks).filter((c) => !c.ok)).toEqual([]);
  });

  it('대화방을 삭제해도 캐릭터 기억은 남고 원본 연결만 끊긴다 / 모든 대화 삭제·전체 초기화', async () => {
    vi.useFakeTimers();
    try {
      const { MemoryDriver } = await import('@/storage/memoryDriver');
      const { initPersistence, shutdownPersistence } = await import('@/storage/persistence');
      await shutdownPersistence();
      useChat.getState().loadData([], {});
      useMemories.getState().loadMemories([]);
      await initPersistence(() => new MemoryDriver());
      const id = useChat.getState().ensureDirect('aemeath')!;
      const g = useChat.getState().createGroup('모임', ['aemeath', 'lily'])!;
      useChat.getState().send(id, '나 커피 좋아해');
      vi.advanceTimersByTime(10_000);
      useChat.getState().send(g, '나 피자 좋아해');
      vi.advanceTimersByTime(10_000);
      const kinds = () => useMemories.getState().memories.map((m) => `${m.scope}:${m.value}`).sort();
      expect(kinds()).toEqual(['character:커피', 'conversation:피자']);
      // regenerate는 재추출하지 않는다
      const before = useMemories.getState().memories.length;
      useChat.getState().regenerate(id);
      vi.advanceTimersByTime(10_000);
      expect(useMemories.getState().memories.length).toBe(before);
      await deleteMemoriesNow(useMemories.getState().memories.filter((m) => m.value === '커피').map((m) => m.id));
      useChat.getState().regenerate(id);
      vi.advanceTimersByTime(10_000);
      expect(kinds()).toEqual(['conversation:피자']); // 지운 기억이 재생성으로 되살아나지 않음
      useChat.getState().send(id, '나 차 좋아해');
      vi.advanceTimersByTime(10_000);
      await deleteConversationNow(g);
      expect(kinds()).toEqual(['character:차']); // 단체방 기억은 삭제
      await deleteConversationNow(id);
      const left = useMemories.getState().memories;
      expect(left).toHaveLength(1);
      expect(left[0]).toMatchObject({ sourceDeleted: true });
      expect(left[0]!.sourceMessageId).toBeUndefined();
      useChat.getState().ensureDirect('aemeath');
      await clearConversationsNow();
      expect(useMemories.getState().memories).toHaveLength(1);
      await resetAllNow();
      expect(useMemories.getState().memories).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
