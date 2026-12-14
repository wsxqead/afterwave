import { describe, expect, it } from 'vitest';
import raw from '../characters/aemeath/dialogues/draft-30.json';
import type { DialoguePattern } from '@/types/characterData';

const patterns = raw.patterns as unknown as DialoguePattern[];

const EMOTIONS = ['neutral', 'happy', 'smile', 'surprised', 'sad', 'worried', 'serious', 'embarrassed', 'angry', 'thoughtful'];
const CATEGORIES = [
  'greeting',
  'daily-time',
  'daily',
  'interest',
  'life',
  'emotion',
  'comfort',
  'praise-thanks',
  'joke',
  'self',
  'lore',
  'others',
  'relationship',
  'followup',
  'fallback',
];
/** 원작 한국어 대사(S09/S10에서 확인한 것) — 그대로 복제 금지 */
const ORIGINAL_LINES = [
  '제가 당신의 자랑이었으면 좋겠어요',
  '저는, 그저 당신이 평온하고 행복하게 살길 바랄 뿐이에요',
  '유행하는 음식이나 아직 안 먹어본 음식이라면 뭐든지 다 좋아해요',
  '특별히 못 먹는 건 없고, 뭐든 다 잘 먹는 편이에요',
  '다들 함께 웃고 즐기면서 하는 일이 좋아요',
  '함께 세계를 구하러 가요',
  '즐거운 여행 되시길',
  '슬퍼하지 마세요',
  '컨디션 좋은데',
  '완전 럭키',
  '졸업 축하해',
  '걱정 마, 난 괜찮아',
];

// 자동 테스트는 명확한 데이터 오류만 검사한다. 말투·문맥의 자연스러움은 단어 금지 규칙으로 판단하지 않고 사용자 검수로 확인한다. (Phase 1-3 정책)
describe('에이메스 대표 패턴 초안 30개', () => {
  it('30개이며 분류별 수량이 요청과 같다', () => {
    expect(patterns).toHaveLength(30);
    const g = (cats: string[]) => patterns.filter((p) => cats.includes(p.category)).length;
    expect(g(['greeting'])).toBe(4);
    expect(g(['daily', 'daily-time'])).toBe(5);
    expect(g(['life'])).toBe(3);
    expect(g(['interest'])).toBe(3);
    expect(g(['comfort'])).toBe(4);
    expect(g(['joke', 'emotion'])).toBe(4);
    expect(g(['self', 'lore'])).toBe(3);
    expect(g(['relationship', 'followup'])).toBe(2);
    expect(g(['fallback'])).toBe(2);
  });
  it('ID가 고유하고 형식이 맞으며 모두 draft', () => {
    const ids = patterns.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of patterns) {
      expect(p.id).toMatch(/^aemeath\.[a-z-]+\.\d{3}$/);
      expect(p.characterId).toBe('aemeath');
      expect(p.review).toBe('draft');
    }
  });
  it('필수 필드와 값 범위가 올바르다', () => {
    for (const p of patterns) {
      expect(CATEGORIES).toContain(p.category);
      expect(p.intent.length).toBeGreaterThan(0);
      expect(Array.isArray(p.inputExamples) && p.inputExamples.length > 0).toBe(true);
      expect(Array.isArray(p.keywords)).toBe(true);
      expect(Array.isArray(p.excludeKeywords)).toBe(true);
      expect(p.responses.length).toBeGreaterThanOrEqual(2);
      expect(typeof p.scope.direct).toBe('boolean');
      expect(typeof p.scope.group).toBe('boolean');
      expect(p.basis.length).toBeGreaterThan(0);
      for (const r of p.responses) {
        expect(EMOTIONS).toContain(r.emotion);
        expect(r.text.length).toBeGreaterThan(5);
        expect(r.text.length).toBeLessThanOrEqual(200);
      }
    }
  });
  it('응답 문장이 중복되지 않는다', () => {
    const texts = patterns.flatMap((p) => p.responses.map((r) => r.text));
    expect(new Set(texts).size).toBe(texts.length);
  });
  it('템플릿 변수는 {userName}만 쓰며 괄호가 맞다', () => {
    for (const p of patterns)
      for (const r of p.responses) {
        const vars = [...r.text.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
        for (const v of vars) expect(v).toBe('userName');
        expect(r.text.split('{').length).toBe(r.text.split('}').length);
      }
  });
  it('원작 대사를 그대로 복제하지 않는다', () => {
    for (const p of patterns) for (const r of p.responses) for (const line of ORIGINAL_LINES) expect(r.text).not.toContain(line);
  });
  it('시험 적용 중에도 approved로 바뀌지 않았다 (검수 완료와 구분)', () => {
    expect(patterns.every((p) => p.review === 'draft')).toBe(true);
  });
});
