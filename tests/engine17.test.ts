import { describe, expect, it } from 'vitest';
import raw from '../characters/aemeath/dialogues/draft-500.json';
import type { DialoguePattern } from '@/types/characterData';
import { detectStates } from '@/engines/dialogue/states';
import { contentStats, normalize } from '@/engines/dialogue/normalize';
import { analyzeTraits } from '@/engines/dialogue/traits';
import { fallbackKind } from '@/engines/dialogue/fallback';
import { chat, chatAfter } from './helpers/chat';

const patterns = raw.patterns as unknown as DialoguePattern[];
const id = (u: string, kind: 'direct' | 'group' = 'direct') =>
  (kind === 'group' ? chat('group', { participants: ['aemeath', 'lily'], targetId: null }) : chat()).ask(u)[0]!.debug!.patternId?.replace('aemeath.', '');
const kindOf = (u: string, hasPrev = false) => {
  const n = normalize(u);
  return fallbackKind(n, analyzeTraits(u), hasPrev, /[?？]/.test(u));
};

describe('Phase 1-7 공통 엔진: 상태 극성·부분 문자열·주체', () => {
  it('피곤하다는 말에 기쁜 소식(축하) 패턴이 응답하지 않는다 (단체방 포함)', () => {
    for (const kind of ['direct', 'group'] as const) {
      const r = (kind === 'group' ? chat('group', { participants: ['aemeath', 'lily'], targetId: null }) : chat()).ask('나 오늘 너무 피곤해')[0]!;
      expect(r.patternId, kind).not.toBe('aemeath.emotion.002');
      expect(r.text, kind).not.toMatch(/잘됐어요|축하/);
    }
  });
  it('반대로 기쁜 말에 위로 패턴이 응답하지 않는다', () => {
    expect(id('나 오늘 너무 기뻐')).toBe('emotion.002');
  });
  it('짧은 키워드가 다른 단어의 중간에 걸려도 적중으로 세지 않는다 ("만들어줄까"의 "들어줄")', () => {
    expect(id('요리하는 걸 좋아하는데 뭐 만들어줄까')).not.toBe('comfort.004');
    expect(id('고민 좀 들어줄래?')).toBe('comfort.004');
  });
  it('주어가 생략된 예/아니오 상태 질문은 상대(에이메스)에게 묻는 말이다', () => {
    expect(analyzeTraits('혹시 지금 아픈 데 있어요?').aboutChar).toBe(true);
    expect(analyzeTraits('나 왜 이렇게 피곤하지').aboutChar).toBe(false);
    expect(analyzeTraits('요즘 힘들어').aboutChar).toBe(false);
    expect(id('혹시 지금 아픈 데 있어요?')).toBe('emotion.039');
  });
  it('기쁨·행복의 부정은 기분이 좋지 않은 상태로 읽는다', () => {
    expect(detectStates(normalize('별로 기분이 좋진 않아')).get('lowmood')?.pos).toBe(true);
    expect(id('별로 기분이 좋진 않아')).toBe('emotion.017');
  });
  it('분노 상태와 새벽에 깨는 불면 표현을 감지한다', () => {
    expect(detectStates(normalize('화가 나서 잠이 안 와')).get('anger')?.pos).toBe(true);
    expect(detectStates(normalize('요즘 새벽에 자꾸 깨')).get('insomnia')?.pos).toBe(true);
  });
  it('조사·군말을 뺀 내용어로 키워드 커버리지를 본다', () => {
    expect(contentStats(normalize('혹시 에이메스랑 더 친해지고 싶어')).chars).toBeLessThan(normalize('혹시 에이메스랑 더 친해지고 싶어').replace(/\s/g, '').length);
  });
  it('문장 전체가 한 패턴에 확실히 맞으면 요청 절 하나로 줄이지 않는다', () => {
    expect(id('에이메스 결말에서 희생했다던데 사실이야?')).toBe('lore.026');
  });
});

describe('Phase 1-7 공통 엔진: 폴백 종류', () => {
  it('입력 특징으로 매칭 실패의 종류를 구분한다', () => {
    expect(kindOf('아니 그게 아니라 고양이 말이야', true)).toBe('correction');
    expect(kindOf('이번 챕터 결말이 어떻게 돼?')).toBe('lore');
    expect(kindOf('그건 왜 그런 건데?', true)).toBe('followup');
    expect(kindOf('너는 어제 뭐 했어?')).toBe('char');
    expect(kindOf('요즘 마음이 영 안 편해서 아무것도 못 하겠어')).toBe('emotion');
    expect(kindOf('기분이 별로라서 입맛도 없고 멍해')).toBe('emotion');
    expect(kindOf('블라블라 쿵따리 샤바라 빠빠빠')).toBe('plain');
  });
  it('실패 종류에 맞는 응답 후보를 쓴다 (정정·후속·원작 질문)', () => {
    const fb = (kind: string, pid: string) => patterns.find((p) => p.id === pid)!.responses.filter((r) => r.for?.includes(kind)).map((r) => r.text);
    const c1 = chatAfter('안녕하세요. 잘 지냈어요?', 'aemeath.greeting.001');
    const t1 = c1.ask('아니 그게 아니라 내 말은 그게 아니야')[0]!;
    expect(t1.debug!.matchFailed || t1.patternId === 'aemeath.followup.013').toBe(true);
    if (t1.debug!.matchFailed) expect(fb('correction', 'aemeath.fallback.001')).toContain(t1.text);
    const t2 = chat().ask('이번 버전 스토리 결말이 어떻게 돼?')[0]!;
    if (t2.debug!.matchFailed) expect(fb('lore', 'aemeath.fallback.002')).toContain(t2.text);
  });
  it('폴백 패턴은 2개 그대로이고 태그 없는 기본 후보가 남아 있다 (패턴 수 500 유지)', () => {
    expect(patterns).toHaveLength(500);
    for (const pid of ['aemeath.fallback.001', 'aemeath.fallback.002']) {
      const p = patterns.find((x) => x.id === pid)!;
      expect(p.responses.some((r) => !r.for?.length)).toBe(true);
      expect(p.responses.some((r) => r.for?.length)).toBe(true);
    }
  });
});

describe('Phase 1-7: 수정한 기존 패턴은 ID가 유지되고 draft다', () => {
  it('수정 목록의 패턴이 모두 존재하고 draft이며 사유가 reviewNote에 남아 있다', () => {
    const meta = raw._meta as unknown as { modifiedPhase17: string[] };
    expect(meta.modifiedPhase17.length).toBeGreaterThanOrEqual(10);
    for (const pid of meta.modifiedPhase17) {
      const p = patterns.find((x) => x.id === pid)!;
      expect(p.review).toBe('draft');
      expect(p.reviewNote).toContain('Phase 1-7');
    }
  });
});
