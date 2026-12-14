import { describe, expect, it } from 'vitest';
import { PATTERN_CONTENT, createOfflineEngine, mockEngine, MATCH_THRESHOLD, appEngine } from '@/engines/dialogue';
import { extractUserName, hasNegation, normalize, similarity } from '@/engines/dialogue/normalize';
import type { ChatMessage } from '@/types';

const patterns = PATTERN_CONTENT.aemeath!;
const seeded = () => {
  let s = 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

/** 한 대화를 이어가며 엔진에 묻는 헬퍼 (스토어 없이 history를 직접 쌓는다) */
function chat(
  kind: 'direct' | 'group' = 'direct',
  opts: { userName?: string | null; participants?: string[]; targetId?: string | null } = {},
) {
  const engine = createOfflineEngine({ content: PATTERN_CONTENT, fallback: mockEngine, rng: seeded() });
  const history: ChatMessage[] = [];
  let n = 0;
  const ask = (text: string, avoid: string[] = []) => {
    history.push({ id: `u${n++}`, conversationId: 'c', role: 'user', text, createdAt: n, mock: false });
    const turns = engine.respond({
      conversation: { id: 'c', kind, participantIds: opts.participants ?? ['aemeath'] },
      userMessage: { text, targetId: opts.targetId ?? null },
      history,
      context: {
        userName: opts.userName === undefined ? '여행자' : opts.userName,
        now: new Date(2026, 0, 1, 9).getTime(),
        avoidTexts: avoid,
      },
    });
    for (const t of turns)
      history.push({
        id: `a${n++}`,
        conversationId: 'c',
        role: 'character',
        characterId: t.speakerId,
        text: t.text,
        emotion: t.emotion,
        patternId: t.patternId,
        debug: t.debug,
        createdAt: n,
        mock: t.mock,
      });
    return turns;
  };
  return { ask, history };
}
const idOf = (text: string) => chat().ask(text)[0]!.debug!.patternId;

describe('정규화·유사도', () => {
  it('문장부호·웃음·반복 글자를 정리한다', () => {
    expect(normalize('  안녕~~!!  ')).toBe('안녕');
    expect(normalize('하이이이이 ㅋㅋㅋ')).toBe('하이');
    expect(normalize('ＡＢＣ  Test')).toBe('abc test');
  });
  it('어미가 달라도 유사하고 다른 내용어는 낮다', () => {
    expect(similarity('피곤해', '피곤해요')).toBeGreaterThan(0.6);
    expect(similarity('주식 추천해줘', '메뉴 추천해줘')).toBeLessThan(0.5);
  });
  it('부정 표현 감지', () => {
    expect(hasNegation('안 피곤해')).toBe(true);
    expect(hasNegation('피곤하지 않아')).toBe(true);
    expect(hasNegation('안녕')).toBe(false);
  });
  it('이름 소개만 추출하고 질문은 무시한다', () => {
    expect(extractUserName('내 이름은 철수야')).toBe('철수');
    expect(extractUserName('저는 민지라고 해요')).toBe('민지');
    expect(extractUserName('저는 학생이에요')).toBeNull();
    expect(extractUserName('이름이 뭐야?')).toBeNull();
  });
});

describe('패턴 매칭 (개인 대화)', () => {
  const cases: [string, string][] = [
    ['안녕하세요', 'aemeath.greeting.001'],
    ['안녕', 'aemeath.greeting.002'],
    ['오랜만이야', 'aemeath.greeting.003'],
    ['좋은 아침~', 'aemeath.daily-time.001'],
    ['밥 먹었어?', 'aemeath.daily.001'],
    ['오늘 뭐 했어?', 'aemeath.daily.002'],
    ['잘 자', 'aemeath.daily-time.002'],
    ['심심해', 'aemeath.daily.003'],
    ['좋아하는 음식이 뭐야?', 'aemeath.life.001'],
    ['뭐 먹을까?', 'aemeath.life.002'],
    ['배가 고프다', 'aemeath.life.002'],
    ['싫어하는 음식 있어?', 'aemeath.life.003'],
    ['음악 좋아해?', 'aemeath.interest.001'],
    ['노래 불러줘', 'aemeath.interest.002'],
    ['게임 좋아해?', 'aemeath.interest.003'],
    ['너무 피곤해', 'aemeath.comfort.001'],
    ['너무 지쳤어', 'aemeath.comfort.001'],
    ['외로워', 'aemeath.comfort.002'],
    ['내가 다 망쳤어', 'aemeath.comfort.003'],
    ['고민이 있어', 'aemeath.comfort.004'],
    ['너 귀여워', 'aemeath.joke.001'],
    ['농담 해줘', 'aemeath.joke.002'],
    ['기분 어때?', 'aemeath.emotion.001'],
    ['나 오늘 너무 기뻐', 'aemeath.emotion.002'],
    ['자기소개 해줘', 'aemeath.self.001'],
    ['플릿 스노우플러프가 뭐야?', 'aemeath.self.002'],
    ['전자 유령이 뭐야?', 'aemeath.lore.001'],
    ['우리 친구야?', 'aemeath.relationship.001'],
    ['내 이름은 철수야', 'aemeath.greeting.004'],
  ];
  it.each(cases)('"%s" → %s', (input, expected) => {
    expect(idOf(input)).toBe(expected);
  });
  it('매칭 점수와 감정, 응답 후보 ID, 진단 정보를 돌려준다', () => {
    const [t] = chat().ask('피곤해');
    const d = t!.debug!;
    expect(t!.mock).toBe(false);
    expect(d.matchFailed).toBe(false);
    expect(d.score).toBeGreaterThanOrEqual(MATCH_THRESHOLD);
    expect(d.responseId).toMatch(/^aemeath\.comfort\.001#[1-3]$/);
    expect(d.emotion).toBe(t!.emotion);
    expect(d.candidates[0]!.patternId).toBe('aemeath.comfort.001');
  });
});

describe('매칭 실패·부정·제외', () => {
  it('패턴에 없는 입력은 관련 없는 응답 대신 폴백(재질문)', () => {
    const d = chat().ask('asdf qwer')[0]!.debug!;
    expect(d.matchFailed).toBe(true);
    expect(d.patternId).toBe('aemeath.fallback.001');
    expect(d.reason).toBe('fallback-low-score');
  });
  it('모르는 사실을 묻는 질문은 "모르는 정보" 폴백', () => {
    const d = chat().ask('지구에서 제일 높은 산이 뭐야?')[0]!.debug!;
    expect(d.patternId).toBe('aemeath.fallback.002');
    expect(d.reason).toBe('fallback-question');
  });
  it.each(['피곤하지 않아', '안 피곤해', '심심하지 않아'])('부정 표현 "%s"은 위로 패턴이 아니라 상태 보고 패턴(emotion.003)으로 간다', (t) => {
    const d = chat().ask(t)[0]!.debug!;
    expect(d.matchFailed).toBe(false);
    expect(d.patternId).toBe('aemeath.emotion.003');
  });
  it('의미가 비슷하지 않은 부정문은 "지 않아" 꼬리 때문에 엉뚱한 부정 패턴으로 가지 않는다', () => {
    const id = chat().ask('슬프지 않아')[0]!.debug!.patternId;
    expect(['aemeath.emotion.003', 'aemeath.emotion.004']).not.toContain(id);
  });
  it('점수가 낮은 입력은 임계값 미만이다', () => {
    const d = chat().ask('오늘 주식 시장 전망 알려줘')[0]!.debug!;
    expect(d.score).toBeLessThan(MATCH_THRESHOLD);
  });
  it('이름을 묻는 질문을 이름 소개로 착각하지 않는다', () => {
    expect(idOf('이름이 뭐야?')).toBe('aemeath.self.001');
  });
});

describe('문맥', () => {
  it('첫 인사 패턴은 첫 대화에서만, 이후 인사는 가벼운 인사로', () => {
    const c = chat();
    expect(c.ask('안녕하세요')[0]!.debug!.patternId).toBe('aemeath.greeting.001');
    expect(c.ask('안녕하세요')[0]!.debug!.patternId).toBe('aemeath.greeting.002');
  });
  it('위로 직후의 회사 이야기는 "이어 듣는 응답"이 아니라 일·학교 이야기 패턴으로 받는다 (Phase 1-4)', () => {
    const c = chat();
    c.ask('너무 피곤해');
    const d = c.ask('오늘 회사에서 일이 너무 많았어')[0]!.debug!;
    expect(d.patternId).toBe('aemeath.daily.005');
    expect(d.patternId).not.toBe('aemeath.followup.001');
  });
  it('위로 직후라도 의미 없는 입력은 후속 응답으로 받지 않는다', () => {
    const c = chat();
    c.ask('너무 피곤해');
    expect(c.ask('asdf zzz')[0]!.debug!.reason).toBe('fallback-low-score');
  });
  it('문맥 없이 같은 입력이면 후속 응답으로 새지 않는다', () => {
    expect(chat().ask('오늘 회사에서 일이 너무 많았어')[0]!.debug!.usedContext).toBe(false);
  });
  it('위로 직후라도 질문이면 후속 응답을 쓰지 않는다', () => {
    const c = chat();
    c.ask('너무 피곤해');
    expect(c.ask('지구에서 제일 높은 산이 뭐야?')[0]!.debug!.reason).toBe('fallback-question');
  });
});

describe('응답 선택', () => {
  it('같은 질문을 반복하면 최근에 쓴 응답을 피한다 (후보 수만큼은 겹치지 않음)', () => {
    const c = chat();
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) seen.add(c.ask('피곤해')[0]!.text);
    expect(seen.size).toBe(3);
  });
  it('모든 후보를 썼다면 가장 오래전에 쓴 것을 다시 쓴다', () => {
    const c = chat();
    const first = c.ask('심심해')[0]!.text;
    c.ask('심심해');
    c.ask('심심해');
    expect(c.ask('심심해')[0]!.text).toBe(first);
  });
  it('재생성 시 avoidTexts에 있는 문장은 다시 나오지 않는다', () => {
    const c = chat();
    const first = c.ask('피곤해')[0]!.text;
    const again = createOfflineEngine({ content: PATTERN_CONTENT, fallback: mockEngine, rng: () => 0 }).respond({
      conversation: { id: 'x', kind: 'direct', participantIds: ['aemeath'] },
      userMessage: { text: '피곤해', targetId: null },
      history: [],
      context: { avoidTexts: [first] },
    })[0]!;
    expect(again.text).not.toBe(first);
  });
  it('사용자 이름 템플릿: 이름이 없으면 {userName} 변형을 쓰지 않고, 자리표시자가 남지 않는다', () => {
    for (let i = 0; i < 20; i++) {
      const c = chat('direct', { userName: null });
      for (const q of ['오늘 뭐 했어?', '좋아하는 음식이 뭐야?', '기분 어때?', '우리 친구야?', '취미가 뭐야?']) {
        const text = c.ask(q)[0]!.text;
        expect(text).not.toContain('{');
      }
    }
  });
  it('사용자 이름 소개는 입력의 이름을 사용한다', () => {
    const text = chat('direct', { userName: null }).ask('내 이름은 철수야')[0]!.text;
    expect(text).not.toContain('{');
  });
  it('이름을 연속해서 부르지 않는다', () => {
    const c = chat('direct', { userName: '철수' });
    let named = 0;
    for (const q of ['오늘 뭐 했어?', '좋아하는 음식이 뭐야?', '기분 어때?', '취미가 뭐야?', '싫어하는 음식 있어?']) {
      if (c.ask(q)[0]!.text.includes('철수님')) named++;
    }
    expect(named).toBeLessThanOrEqual(2);
  });
});

describe('단체방·Mock 분리', () => {
  it('에이메스가 없는 대화는 기존 Mock 응답을 그대로 유지한다', () => {
    const t = appEngine.respond({
      conversation: { id: 'd', kind: 'direct', participantIds: ['shorekeeper'] },
      userMessage: { text: '안녕', targetId: null },
      history: [],
    })[0]!;
    expect(t.mock).toBe(true);
    expect(t.text).toContain('[Mock');
    expect(t.debug).toBeUndefined();
  });
  it('단체방에서는 에이메스만 패턴 응답, 나머지는 Mock', () => {
    const turns = chat('group', { participants: ['aemeath', 'cartethyia', 'hsin'] }).ask('안녕하세요');
    expect(turns.map((t) => t.speakerId)).toEqual(['aemeath', 'cartethyia', 'hsin']);
    expect(turns[0]!.mock).toBe(false);
    expect(turns[0]!.patternId).toBeTruthy();
    expect(turns[1]!.mock).toBe(true);
    expect(turns[2]!.mock).toBe(true);
  });
  it('단체방에서는 개인 전용 패턴(위로)을 쓰지 않는다', () => {
    const d = chat('group', { participants: ['aemeath', 'cartethyia'], targetId: 'aemeath' }).ask('너무 피곤해')[0]!.debug!;
    expect(d.patternId).not.toBe('aemeath.comfort.001');
    expect(d.matchFailed).toBe(true);
  });
  it('모든 패턴이 존재하는 캐릭터 id를 가진다', () => {
    expect(patterns.every((p) => p.characterId === 'aemeath')).toBe(true);
  });
});
