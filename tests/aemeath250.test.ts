import { describe, expect, it } from 'vitest';
import raw from '../characters/aemeath/dialogues/draft-250.json';
import base100 from '../characters/aemeath/dialogues/draft-100.json';
import type { DialoguePattern } from '@/types/characterData';


const patterns = raw.patterns as unknown as DialoguePattern[];
const base = base100.patterns as unknown as DialoguePattern[];
const meta = raw._meta as unknown as { expansion250: Record<string, string[]>; status: string };

const EMOTIONS = ['neutral', 'happy', 'smile', 'surprised', 'sad', 'worried', 'serious', 'embarrassed', 'angry', 'thoughtful'];
const EXPECTED_NEW: Record<string, number> = {
  '일상 및 생활': 25,
  '후속 질문 및 문맥 연결': 20,
  '감정 및 상태 표현': 20,
  '취미 및 관심사': 20,
  '애정 및 관계': 15,
  '시간 및 일상 이벤트': 15,
  '에이메스 자신 및 원작 설정': 15,
  '단체 대화 전용 반응': 10,
  '재질문 및 주제 전환': 10,
};
const ORIGINAL_LINES = ['제가 당신의 자랑이었으면 좋겠어요', '저는, 그저 당신이 평온하고 행복하게 살길 바랄 뿐이에요', '유행하는 음식이나 아직 안 먹어본 음식이라면 뭐든지 다 좋아해요', '특별히 못 먹는 건 없고, 뭐든 다 잘 먹는 편이에요', '다들 함께 웃고 즐기면서 하는 일이 좋아요', '함께 세계를 구하러 가요', '즐거운 여행 되시길', '슬퍼하지 마세요', '컨디션 좋은데', '완전 럭키', '졸업 축하해', '걱정 마, 난 괜찮아', '정말 터무니없고, 오만하고 욕심 많은 꿈이었죠', '소원을 빌어보세요'];

/** draft-250.json은 Phase 1-5 기준본(수정 금지)이다. 앱은 draft-500.json을 읽는다 — tests/aemeath500.test.ts. 이 파일은 기준본의 무결성만 검사한다. */
describe('에이메스 패턴 250개 기준본 (draft-250.json)', () => {
  it('250개이며 신규 150개의 분류별 수량이 요청과 같다', () => {
    expect(patterns).toHaveLength(250);
    expect(Object.fromEntries(Object.entries(meta.expansion250).map(([k, v]) => [k, v.length]))).toEqual(EXPECTED_NEW);
    const ids = Object.values(meta.expansion250).flat();
    expect(ids).toHaveLength(150);
    expect(new Set(ids).size).toBe(150);
    const baseIds = new Set(base.map((p) => p.id));
    for (const id of ids) expect(baseIds.has(id)).toBe(false);
  });
  it('기존 100개의 ID가 모두 유지되고 순서도 그대로다 (삭제 없음)', () => {
    expect(patterns.slice(0, 100).map((p) => p.id)).toEqual(base.map((p) => p.id));
  });
  it('ID가 고유하고 형식이 맞으며 전부 draft다 (approved로 바뀐 것이 없다)', () => {
    const ids = patterns.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of patterns) {
      expect(p.id).toMatch(/^aemeath\.[a-z-]+\.\d{3}$/);
      expect(p.id.split('.')[1]).toBe(p.category);
      expect(p.review).toBe('draft');
    }
    expect(meta.status).toBe('draft');
  });
  it('필수 필드와 값 범위가 올바르다', () => {
    for (const p of patterns) {
      expect(p.inputExamples.length, p.id).toBeGreaterThan(0);
      expect(p.responses.length, p.id).toBeGreaterThanOrEqual(2);
      expect(p.basis.length, p.id).toBeGreaterThan(0);
      for (const r of p.responses) {
        expect(EMOTIONS).toContain(r.emotion);
        expect(r.text.length, p.id).toBeGreaterThan(4);
        expect(r.text.length, p.id).toBeLessThanOrEqual(200);
      }
    }
  });
  it('신규 150개는 근거 구분 태그를 reviewNote에 가진다 ([원작 확인]·[성향 기반 창작]·[Afterwave 가상 설정]·[AI 추정]·[재현도 불확실])', () => {
    for (const p of patterns.slice(100)) expect(p.reviewNote ?? '', p.id).toMatch(/\[(원작 확인|성향 기반 창작|Afterwave 가상 설정|AI 추정|재현도 불확실)/);
  });
  it('응답 문장이 모든 패턴에 걸쳐 중복되지 않는다', () => {
    const texts = patterns.flatMap((p) => p.responses.map((r) => r.text));
    const dup = texts.filter((t, i) => texts.indexOf(t) !== i);
    expect(dup).toEqual([]);
  });
  it('같은 의도의 입력 예시가 서로 다른 패턴에 중복 등록되지 않는다', () => {
    const seen = new Map<string, string>();
    const dup: string[] = [];
    for (const p of patterns)
      for (const ex of p.inputExamples) {
        if (ex.startsWith('(')) continue;
        const key = ex.replace(/[\s?!.~]/g, '');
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
  it('원작 대사를 그대로 복제하지 않고, 사용자를 "당신"으로 부르지 않는다', () => {
    for (const p of patterns) for (const r of p.responses) for (const line of ORIGINAL_LINES) expect(r.text).not.toContain(line);
    for (const p of patterns.slice(30)) for (const r of p.responses) expect(r.text, p.id).not.toContain('당신');
  });
  it('기억 기능이 없는데 기억·저장을 약속하는 문장이 없다', () => {
    for (const p of patterns) for (const r of p.responses) expect(r.text, p.id).not.toMatch(/기억해 둘게|잊지 않을게|저장해 둘게|기억할게/);
  });
  it('조건 문자열은 엔진이 이해하는 형식뿐이다', () => {
    const ok = /^(first_conversation|prev_turn_exists|returning_user|relationship\.stage == new|structural|kw:strong|prev_asked|prev_rephrasable|rephrase|rephrase-short|prev_pattern:[\w.|-]+|prev_category:[a-z|-]+|utter:(yes|no|unsure|ask-back|ack|dismiss|question|statement|past|past-ref|progressive|future|cause|self|third|upcoming|why|really|then-what|which|metoo|like|dislike|disagree|agree-seek|preference)|tense:not-past-ref|state\??:(sleepy|tired|hungry|pain|sad|joy|anxious|lonely|bored|comfy|ashamed|lowmood|touched|relieved|disappointed|stuffy|excited|lethargic)(-neg)?|act:(meal|wash|work):(done|notyet|about|just)|group:(open|targeted|other)|time:(morning|afternoon|evening|night)(\(선택\))?)$/;
    for (const p of patterns) for (const c of p.conditions) expect(c, p.id).toMatch(ok);
  });
  it('단체방 전용 패턴은 개인 대화 범위가 없고 group 조건을 가진다', () => {
    const groupOnly = patterns.filter((p) => !p.scope.direct && p.scope.group);
    expect(groupOnly.length).toBeGreaterThanOrEqual(10);
    for (const p of groupOnly) expect(p.conditions.some((c) => c.startsWith('group:')), p.id).toBe(true);
    for (const id of meta.expansion250['단체 대화 전용 반응']) expect(patterns.find((p) => p.id === id)!.scope.direct).toBe(false);
  });
  it('응답 감정 분포: 놀람·당황·진지함·의아함이 이전(100개)보다 넓게 쓰인다', () => {
    const count = (list: DialoguePattern[], e: string) => list.flatMap((p) => p.responses).filter((r) => r.emotion === e).length;
    expect(count(patterns, 'surprised')).toBeGreaterThanOrEqual(25);
    expect(count(patterns, 'embarrassed')).toBeGreaterThanOrEqual(30);
    expect(count(patterns, 'serious')).toBeGreaterThanOrEqual(15);
    expect(count(patterns, 'angry')).toBeGreaterThanOrEqual(1);
    // 한 감정이 전체의 1/3을 넘지 않는다
    const all = patterns.flatMap((p) => p.responses);
    for (const e of EMOTIONS) expect(count(patterns, e) / all.length, e).toBeLessThan(0.34);
  });
  it('상담원식 권유("천천히/편하게/무리하지") 사용이 응답의 6%를 넘지 않는다 (금지는 아님)', () => {
    const all = patterns.flatMap((p) => p.responses);
    const n = all.filter((r) => /천천히|편하게|무리하지|같이 정리|스스로에게/.test(r.text)).length;
    expect(n / all.length).toBeLessThan(0.06);
  });
  it('질문으로 끝나는 응답은 전체의 35%를 넘지 않는다', () => {
    const all = patterns.flatMap((p) => p.responses);
    expect(all.filter((r) => /[?？]$/.test(r.text.trim())).length / all.length).toBeLessThan(0.35);
  });
});
