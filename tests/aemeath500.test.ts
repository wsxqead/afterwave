import { describe, expect, it } from 'vitest';
import raw from '../characters/aemeath/dialogues/draft-500.json';
import base250 from '../characters/aemeath/dialogues/draft-250.json';
import type { DialoguePattern } from '@/types/characterData';
import { PATTERN_CONTENT } from '@/engines/dialogue';
import { detectStates } from '@/engines/dialogue/states';
import { normalize } from '@/engines/dialogue/normalize';
import { reaskedSlot, withoutReask } from '@/engines/dialogue/reask';
import { chat, chatAfter } from './helpers/chat';
import { EMOTIONS, lintPatterns, ratios } from './helpers/patternLint';
import { RESOLVED_P16 } from './helpers/scenarios';

declare const require: (id: string) => { readFileSync(path: string, data: string): string };

const patterns = raw.patterns as unknown as DialoguePattern[];
const base = base250.patterns as unknown as DialoguePattern[];
const meta = raw._meta as unknown as { expansion500: Record<string, string[]>; modifiedFrom250: string[]; status: string };
const id = (u: string) => chat().ask(u)[0]!.debug!.patternId?.replace('aemeath.', '');

describe('에이메스 패턴 500개 (draft-500.json)', () => {
  it('500개이며 기존 250개의 ID·순서가 유지된다 (삭제 없음)', () => {
    expect(patterns).toHaveLength(500);
    expect(patterns.slice(0, 250).map((p) => p.id)).toEqual(base.map((p) => p.id));
  });
  it('기존 250개 중 수정된 패턴은 목록에 기록된 것뿐이고 나머지는 기준본과 완전히 같다', () => {
    const changed = patterns.slice(0, 250).filter((p, i) => JSON.stringify(p) !== JSON.stringify(base[i])).map((p) => p.id);
    // Phase 5-A: 대화 품질 회귀 분석에서 확인된 오매칭 수정 3건(excludeKeywords만)은 meta.modifiedPhase5A에 기록되어 있다
    const phase5A = ((meta as unknown as { modifiedPhase5A?: string[] }).modifiedPhase5A ?? []).filter((id) => base.some((p) => p.id === id));
    expect(changed.sort()).toEqual([...meta.modifiedFrom250, ...phase5A].sort());
    expect(meta.modifiedFrom250).toEqual(expect.arrayContaining(['aemeath.followup.036', 'aemeath.emotion.003']));
  });
  it('신규 250개의 분류별 수량이 메타와 같고 합계가 250이다', () => {
    const ids = Object.values(meta.expansion500).flat();
    expect(ids).toHaveLength(250);
    expect(new Set(ids).size).toBe(250);
    expect(new Set(patterns.slice(250).map((p) => p.id))).toEqual(new Set(ids));
  });
  it('전부 draft 상태이며 형식·중복·품질 검사를 통과한다', () => {
    expect(meta.status).toBe('draft');
    expect(patterns.every((p) => p.review === 'draft')).toBe(true);
    expect(lintPatterns(patterns.slice(250), patterns, { requireBasisTag: true })).toEqual([]);
    // 기존 250개도 같은 중복·형식 기준을 만족한다(근거 태그 요구는 신규에만)
    expect(lintPatterns(patterns.slice(100, 250), patterns)).toEqual([]);
  });
  it('단체방 전용 패턴(scope.direct=false)은 group 조건을 가진다', () => {
    const groupOnly = patterns.filter((p) => !p.scope.direct && p.scope.group);
    expect(groupOnly.length).toBeGreaterThanOrEqual(20);
    for (const p of groupOnly) expect(p.conditions.some((c) => c.startsWith('group:')), p.id).toBe(true);
  });
  it('응답 품질 지표: 감정 편중·상담원식·질문형 비율', () => {
    const r = ratios(patterns);
    for (const e of EMOTIONS) expect(r.emotion[e]! / r.responses, e).toBeLessThan(0.34);
    expect(r.counselor).toBeLessThan(0.06);
    expect(r.question).toBeLessThan(0.35);
    const fresh = ratios(patterns.slice(250));
    expect(fresh.question).toBeLessThan(0.25);
    expect(fresh.counselor).toBeLessThan(0.06);
  });
  it('앱의 에이메스 콘텐츠는 draft-500 하나뿐이고 과거 파일(30·100·250)이 로딩되지 않는다', () => {
    expect(PATTERN_CONTENT.aemeath).toHaveLength(500);
    expect(Object.keys(PATTERN_CONTENT)).toEqual(['aemeath', 'cartethyia', 'hsin', 'lily', 'shorekeeper']);
    const src = require('node:fs').readFileSync('src/engines/dialogue/content.ts', 'utf8');
    expect(src).toContain('draft-500.json');
    expect(src).not.toMatch(/draft-(30|100|250)\.json/);
  });
});

describe('패턴 500개 자체 검증: 각 입력 예시가 자기 패턴으로 연결된다', () => {
  const targets = patterns.filter((p) => p.category !== 'fallback');
  const examplesOf = (p: DialoguePattern) => p.inputExamples.filter((e) => !e.startsWith('(') && !e.includes('{userName}'));
  const prevOf = (p: DialoguePattern) => {
    const j = p.conditions.join(' ');
    const list = /(?:prev|recent)_pattern:(\S+)/.exec(j)?.[1]?.split('|')[0];
    const cat = /prev_category:([a-z|-]+)/.exec(j)?.[1]?.split('|')[0];
    const pid = list ?? (cat === 'comfort' ? 'aemeath.comfort.001' : cat === 'relationship' ? 'aemeath.relationship.003' : 'aemeath.daily.002');
    return { text: patterns.find((x) => x.id === pid)!.responses[0]!.text, id: pid };
  };
  it.each(targets.map((p) => [p.id, p] as const))('%s', (_id, p) => {
    const needsPrev = p.conditions.some((c) => c.startsWith('prev_') || c.startsWith('recent_') || c === 'rephrase' || c === 'repeat-prev');
    const group = p.conditions.find((c) => c.startsWith('group:'));
    const groupOnly = !p.scope.direct && p.scope.group;
    const wrong: string[] = [];
    for (const ex of examplesOf(p)) {
      let c;
      if (group || groupOnly) c = chat('group', { participants: ['aemeath', 'lily'], targetId: group === 'group:targeted' ? 'aemeath' : null });
      else if (needsPrev) {
        const prev = prevOf(p);
        c = chatAfter(prev.text, prev.id);
      } else c = chat();
      const asked = p.conditions.includes('utter:question') && !/[?？]$/.test(ex) ? ex + '?' : ex;
      const d = c.ask(asked)[0]!.debug!;
      if (d.patternId !== p.id && !(p.id === 'aemeath.greeting.002' && ex === '안녕하세요')) wrong.push(`「${ex}」→${d.patternId}`);
    }
    expect(wrong).toEqual([]);
  });
});

describe('Phase 1-6 엔진 개선: 공통 상태 구조', () => {
  it('상태 어간에 없던 활용형을 감지한다', () => {
    const has = (t: string, s: string) => detectStates(normalize(t)).get(s as never)?.pos === true;
    expect(has('졸렸어', 'sleepy')).toBe(true);
    expect(has('졸려서 눈이 감겨', 'sleepy')).toBe(true);
    expect(has('하품이 계속 나', 'sleepy')).toBe(true);
    expect(has('완전 방전됐어', 'tired')).toBe(true);
    expect(has('몸이 축 처져', 'tired')).toBe(true);
    expect(has('어깨가 뻐근해', 'pain')).toBe(true);
    expect(has('배에서 꼬르륵 소리가 나', 'hungry')).toBe(true);
    expect(has('외롭고 쓸쓸해', 'lonely')).toBe(true);
    expect(has('잠이 안 와', 'insomnia')).toBe(true);
    expect(has('잠 안 와', 'insomnia')).toBe(true);
    expect(has('밤새 뒤척였어', 'insomnia')).toBe(true);
    expect(has('잠은 잘 잤어', 'insomnia')).toBe(false);
  });
  it('한 문장에 서로 다른 상태가 있으면 복합 상태 패턴이 받는다 (설렘+불면 등)', () => {
    expect(id('내일 소풍이라 설레서 잠이 안 와')).toBe('emotion.030');
    expect(id('설레서 잠이 안 와')).toBe('emotion.030');
    expect(id('피곤한데 잠이 안 와')).toBe('emotion.031');
    expect(id('불안해서 잠이 안 와')).toBe('emotion.032');
    expect(id('배고픈데 졸려')).toBe('emotion.033');
    expect(id('외롭고 심심해')).toBe('emotion.034');
  });
  it('불면 단독은 기존 불면 패턴, 설렘 단독은 설렘 패턴이 받는다 (복합 조건이 단독 패턴을 가로채지 않는다)', () => {
    expect(id('잠이 안 와')).toBe('comfort.009');
    expect(id('두근두근해')).toBe('emotion.029');
  });
});

describe('Phase 1-6 엔진 개선: 캐릭터 자신과 사용자 상태의 구분', () => {
  it('에이메스 자신의 상태를 묻는 말은 에이메스 상태 패턴이 직접 답한다', () => {
    expect(id('너 피곤해?')).toBe('emotion.036');
    expect(id('에이메스는 졸려?')).toBe('emotion.037');
    expect(id('너 배고파?')).toBe('emotion.038');
    expect(id('너는 외롭지 않아?')).toBe('emotion.040');
  });
  it('사용자가 자신의 상태를 말하면 사용자 상태 패턴이 받는다 (에이메스 상태 답변으로 가지 않는다)', () => {
    expect(id('나 피곤해')).not.toBe('emotion.036');
    expect(id('나 졸려')).not.toBe('emotion.037');
    expect(id('에이메스 나 배고파')).not.toBe('emotion.038');
    const states = ['emotion.036', 'emotion.037', 'emotion.038', 'emotion.039', 'emotion.040', 'emotion.041', 'emotion.043', 'emotion.044'];
    for (const u of ['졸려 죽겠다', '너무 피곤해', '배고파', '외로워', '심심해']) expect(states).not.toContain(id(u));
  });
  it('에이메스 상태 응답은 사용자를 단정하지 않고 자신의 상태를 말한다', () => {
    const r = chat().ask('너 피곤해?')[0]!.text;
    expect(r).toMatch(/저는|몸이|마음|전자|피곤/);
  });
});

describe('Phase 1-6 엔진 개선: 문맥 연결', () => {
  it('직전이 아니어도 최근 3번 안의 주제에 이어지는 후속 말을 받는다 (recent_pattern)', () => {
    const c = chat();
    expect(c.ask('네가 보이는 사람이 따로 있어')[0]!.debug!.patternId).toBe('aemeath.lore.015');
    const mid = c.ask('날씨 좋다')[0]!.debug!.patternId;
    expect(mid).not.toBe('aemeath.lore.015');
    expect(c.ask('제일 아쉬운 게 뭐야')[0]!.debug!.patternId).toBe('aemeath.followup.049');
  });
  it('직전 주제(prev_pattern)에 이어지는 후속 말도 받는다', () => {
    const c = chat();
    expect(c.ask('시길룸이 뭐야')[0]!.debug!.patternId).toBe('aemeath.lore.024');
    expect(c.ask('왜 말 못 해?')[0]!.debug!.patternId).toBe('aemeath.followup.046');
  });
  it('최근 주제가 없을 때는 같은 후속 말이 주제별 패턴으로 가지 않는다', () => {
    expect(id('왜 말 못 해?')).not.toBe('followup.046');
    expect(id('제일 아쉬운 게 뭐야')).not.toBe('followup.049');
  });
});

describe('Phase 1-6 엔진 개선: 재설명과 반복 요청의 구분', () => {
  const setup = () => {
    const p = patterns.find((x) => x.id === 'aemeath.lore.001')!;
    return { p, c: chatAfter(p.responses[0]!.text, p.id) };
  };
  it('"그대로 다시 말해줘"는 직전 응답 원문을 그대로 반복한다 (repeat-prev)', () => {
    const { p, c } = setup();
    const t = c.ask('방금 한 말 그대로 다시 말해줘')[0]!;
    expect(t.patternId).toBe('aemeath.followup.081');
    expect(t.text).toContain(p.responses[0]!.text);
  });
  it('반복을 연달아 요청해도 말머리가 겹쳐 쌓이지 않고 원문을 그대로 쓴다', () => {
    const { p, c } = setup();
    c.ask('다시 한번 말해줘');
    const t = c.ask('한 번 더 말해 줘')[0]!;
    expect(t.text.split(p.responses[0]!.text)).toHaveLength(2);
    expect(t.text.length).toBeLessThan(p.responses[0]!.text.length + 30);
  });
  it('"다른 말로 설명해 줘"는 반복이 아니라 같은 패턴의 다른 응답 후보로 재설명한다', () => {
    const { p, c } = setup();
    const t = c.ask('다른 말로 설명해 줘')[0]!;
    expect(t.patternId).toBe('aemeath.followup.036');
    expect(t.text).not.toContain(p.responses[0]!.text);
    expect(p.responses.slice(1).some((r) => t.text.includes(r.text))).toBe(true);
  });
  it('이미 말했다는 지적·같은 말을 반복한다는 지적은 사과하고 새 정보를 지어내지 않는다', () => {
    const c = chat();
    c.ask('안녕');
    expect(c.ask('아까 말했잖아')[0]!.debug!.patternId).toBe('aemeath.followup.082');
    expect(c.ask('또 같은 말이야')[0]!.debug!.patternId).toBe('aemeath.followup.083');
  });
});

describe('Phase 1-6 엔진 개선: 이미 말한 정보를 다시 묻지 않는다', () => {
  it('음식을 말한 뒤에는 "뭐 먹었어요?"를 되묻지 않는다', () => {
    expect(reaskedSlot('저는 먹는 얘기가 즐거워요! 그쪽은 뭐 먹었어요?', ['나 라면 먹었어'], { userName: null })).toBe('meal-what');
    expect(reaskedSlot('그쪽은 뭐 먹었어요?', ['밥 먹었어'], { userName: null })).toBeNull(); // 무엇을 먹었는지는 아직 모름
    expect(withoutReask('저는 먹는 얘기가 즐거워요! 그쪽은 뭐 먹었어요?')).toBe('저는 먹는 얘기가 즐거워요!');
    for (let seed = 1; seed <= 25; seed++) {
      const c = chat('direct', { seed });
      c.ask('나 라면 먹었어');
      const t = c.ask('너 밥 먹었어?')[0]!;
      expect(t.text, `seed ${seed}`).not.toMatch(/뭐 먹었어요\?$/);
    }
  });
  it('이름·아픈 부위·날씨를 이미 말했다면 다시 묻는 문장을 쓰지 않는다', () => {
    expect(reaskedSlot('이름이 뭐예요?', [], { userName: '민지' })).toBe('name');
    expect(reaskedSlot('어디가 아파요?', ['머리가 너무 아파'], { userName: null })).toBe('body-where');
    expect(reaskedSlot('날씨는 어때요?', ['비가 와서 우울해'], { userName: null })).toBe('weather');
    expect(reaskedSlot('어디가 아파요?', ['아파'], { userName: null })).toBeNull();
  });
});

describe('Phase 1-5 한계 입력의 Phase 1-6 개선 결과 (직접 답변)', () => {
  it.each(RESOLVED_P16.map((r) => [r.u, r] as const))('%s', (_u, r) => {
    const c = chat();
    for (const s of r.setup ?? []) c.ask(s);
    expect(c.ask(r.u)[0]!.debug!.patternId).toBe(`aemeath.${r.expect}`);
  });
  it('캐릭터 대상 예/아니오 질문은 첫 문장이 답이다', () => {
    const r = chat().ask('고향이 추워?')[0]!;
    expect(r.debug!.patternId).toBe('aemeath.lore.037');
    expect(r.text).toMatch(/^(네|추워요|많이 추워요)/);
  });
  it('고향 소개 질문은 기존 패턴(lore.004)이 그대로 받는다', () => {
    expect(id('고향이 어디야?')).toBe('lore.004');
  });
});
