import { describe, expect, it } from 'vitest';
import raw from '../characters/aemeath/dialogues/draft-100.json';
import base from '../characters/aemeath/dialogues/draft-30.json';
import type { DialoguePattern } from '@/types/characterData';

const patterns = raw.patterns as unknown as DialoguePattern[];
const basePatterns = base.patterns as unknown as DialoguePattern[];
const meta = raw._meta as unknown as { expansion: Record<string, string[]>; status: string };

const EMOTIONS = ['neutral', 'happy', 'smile', 'surprised', 'sad', 'worried', 'serious', 'embarrassed', 'angry', 'thoughtful'];
const CATEGORIES = ['greeting', 'daily-time', 'daily', 'interest', 'life', 'emotion', 'comfort', 'praise-thanks', 'joke', 'self', 'lore', 'others', 'relationship', 'followup', 'fallback'];
const EXPECTED_NEW: Record<string, number> = {
  '일상 및 잡담': 10,
  '감사 및 칭찬': 8,
  '애정 및 관계': 8,
  '긍정·부정 상태 표현': 8,
  '후속 대화 및 문맥 연결': 10,
  '감정 및 위로': 6,
  '사과 및 화해': 6,
  '시간대별 인사': 5,
  '취미 및 추천': 5,
  '재질문 및 주제 전환': 4,
};
/** 원작 한국어 대사(S09/S10) — 그대로 복제 금지 */
const ORIGINAL_LINES = ['제가 당신의 자랑이었으면 좋겠어요', '저는, 그저 당신이 평온하고 행복하게 살길 바랄 뿐이에요', '유행하는 음식이나 아직 안 먹어본 음식이라면 뭐든지 다 좋아해요', '특별히 못 먹는 건 없고, 뭐든 다 잘 먹는 편이에요', '다들 함께 웃고 즐기면서 하는 일이 좋아요', '함께 세계를 구하러 가요', '즐거운 여행 되시길', '슬퍼하지 마세요', '컨디션 좋은데', '완전 럭키', '졸업 축하해', '걱정 마, 난 괜찮아'];

/** draft-100.json은 Phase 1-4 고정 기준본이다(수정 금지). 앱에 연결된 것은 draft-250.json이며 엔진 연동 검증은 aemeath250.test.ts가 맡는다. */
describe('에이메스 패턴 100개 기준본 (draft-100.json)', () => {
  it('100개이며 신규 70개의 분류별 수량이 요청과 같다', () => {
    expect(patterns).toHaveLength(100);
    expect(Object.fromEntries(Object.entries(meta.expansion).map(([k, v]) => [k, v.length]))).toEqual(EXPECTED_NEW);
    const newIds = Object.values(meta.expansion).flat();
    expect(newIds).toHaveLength(70);
    expect(new Set(newIds).size).toBe(70);
    const baseIds = new Set(basePatterns.map((p) => p.id));
    for (const id of newIds) expect(baseIds.has(id)).toBe(false);
  });
  it('기존 30개의 ID가 모두 유지되고 순서도 그대로다 (삭제 없음)', () => {
    expect(patterns.slice(0, 30).map((p) => p.id)).toEqual(basePatterns.map((p) => p.id));
  });
  it('ID가 고유하고 형식이 맞으며 전부 draft다', () => {
    const ids = patterns.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of patterns) {
      expect(p.id).toMatch(/^aemeath\.[a-z-]+\.\d{3}$/);
      expect(p.id.split('.')[1]).toBe(p.category);
      expect(p.characterId).toBe('aemeath');
      expect(p.review).toBe('draft');
    }
    expect(meta.status).toBe('draft');
  });
  it('필수 필드와 값 범위가 올바르다', () => {
    for (const p of patterns) {
      expect(CATEGORIES).toContain(p.category);
      expect(p.intent.length).toBeGreaterThan(0);
      expect(p.inputExamples.length).toBeGreaterThan(0);
      expect(p.responses.length).toBeGreaterThanOrEqual(2);
      expect(p.basis.length).toBeGreaterThan(0);
      for (const r of p.responses) {
        expect(EMOTIONS).toContain(r.emotion);
        expect(r.text.length).toBeGreaterThan(5);
        expect(r.text.length).toBeLessThanOrEqual(200);
      }
    }
  });
  it('신규 70개는 모두 근거 수준을 reviewNote에 표기한다 ([AI 추정] 또는 [재현도 불확실])', () => {
    for (const p of patterns.slice(30)) expect(p.reviewNote ?? '', p.id).toMatch(/\[AI 추정\]|\[재현도 불확실\]/);
  });
  it('응답 문장이 모든 패턴에 걸쳐 중복되지 않는다', () => {
    const texts = patterns.flatMap((p) => p.responses.map((r) => r.text));
    expect(new Set(texts).size).toBe(texts.length);
  });
  it('같은 의도의 입력 예시가 서로 다른 패턴에 중복 등록되지 않는다', () => {
    const seen = new Map<string, string>();
    const dup: string[] = [];
    for (const p of patterns)
      for (const ex of p.inputExamples) {
        const key = ex.replace(/[\s?!.~]/g, '');
        // greeting.001/002의 "안녕하세요"는 첫 만남 조건으로 구분되는 의도적 중복
        if (seen.has(key) && seen.get(key) !== p.id && key !== '안녕하세요') dup.push(`${ex}: ${seen.get(key)} / ${p.id}`);
        seen.set(key, p.id);
      }
    expect(dup).toEqual([]);
  });
  it('템플릿 변수는 {userName}만 쓰며 괄호가 맞다', () => {
    for (const p of patterns)
      for (const r of p.responses) {
        for (const m of r.text.matchAll(/\{([^}]*)\}/g)) expect(m[1]).toBe('userName');
        expect(r.text.split('{').length).toBe(r.text.split('}').length);
      }
  });
  it('원작 대사를 그대로 복제하지 않는다', () => {
    for (const p of patterns) for (const r of p.responses) for (const line of ORIGINAL_LINES) expect(r.text).not.toContain(line);
  });
  it('사용자를 "당신"(방랑자 전용 호칭)으로 부르지 않는다', () => {
    for (const p of patterns.slice(30)) for (const r of p.responses) expect(r.text).not.toContain('당신');
  });
  it('조건 문자열은 엔진이 이해하는 형식뿐이다', () => {
    const ok = /^(first_conversation|prev_turn_exists|returning_user|relationship\.stage == new|structural|prev_asked|prev_pattern:[\w.|-]+|prev_category:[a-z|-]+|utter:(yes|no|unsure|ask-back|ack|dismiss|question|statement|past|past-ref|progressive|future|cause)|tense:not-past-ref|time:(morning|afternoon|evening|night)(\(선택\))?)$/;
    for (const p of patterns) for (const c of p.conditions) expect(c, p.id).toMatch(ok);
  });
  it('모든 응답을 질문으로 끝내지 않는다 (신규 70개 기준 질문형 응답 비율 ≤ 35%)', () => {
    const rs = patterns.slice(30).flatMap((p) => p.responses.map((r) => r.text.trim()));
    const q = rs.filter((t) => /[?？]$/.test(t)).length;
    expect(q / rs.length).toBeLessThanOrEqual(0.35);
  });
});

describe('기존 패턴 변경 내용은 기준본(draft-30)과 비교해 추적된다', () => {
  it('변경된 기존 패턴에는 Phase 1-4 사유가 reviewNote에 남아 있다', () => {
    const changed = patterns.slice(0, 30).filter((p, i) => JSON.stringify(p) !== JSON.stringify(basePatterns[i]));
    expect(changed.length).toBeGreaterThan(0);
    for (const p of changed) expect(p.reviewNote ?? '', p.id).toContain('Phase 1-4');
  });
});
