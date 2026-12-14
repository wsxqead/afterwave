import type { DialoguePattern } from '@/types/characterData';

/** 패턴 데이터 형식·품질 검사(앱 패턴 파일과 작성 중인 임시 파일에 공통 사용). 말투·자연스러움은 판정하지 않는다. */
export const EMOTIONS = ['neutral', 'happy', 'smile', 'surprised', 'sad', 'worried', 'serious', 'embarrassed', 'angry', 'thoughtful'];

export const CONDITION_FORMAT =
  /^(first_conversation|prev_turn_exists|returning_user|relationship\.stage == new|structural|kw:strong|prev_asked|prev_rephrasable|rephrase|rephrase-short|repeat-prev|subj:char|prev_pattern:[\w.|-]+|recent_pattern:[\w.|-]+|prev_category:[a-z|-]+|utter:(yes|no|unsure|ask-back|ack|dismiss|question|statement|past|past-ref|progressive|future|cause|self|third|upcoming|why|really|then-what|which|metoo|like|dislike|disagree|agree-seek|preference|yesno)|tense:not-past-ref|state\??:(sleepy|tired|hungry|pain|sad|joy|anxious|lonely|bored|comfy|ashamed|lowmood|touched|relieved|disappointed|stuffy|excited|lethargic|insomnia|anger)(-neg)?|act:(meal|wash|work):(done|notyet|about|just)|group:(open|targeted|other)|time:(morning|afternoon|evening|night)(\(선택\))?)$/;

export const BASIS_TAG = /\[(원작 확인|성향 기반 창작|Afterwave 가상 설정|AI 추정|재현도 불확실)/;
export const ORIGINAL_LINES = ['제가 당신의 자랑이었으면 좋겠어요', '저는, 그저 당신이 평온하고 행복하게 살길 바랄 뿐이에요', '유행하는 음식이나 아직 안 먹어본 음식이라면 뭐든지 다 좋아해요', '특별히 못 먹는 건 없고, 뭐든 다 잘 먹는 편이에요', '다들 함께 웃고 즐기면서 하는 일이 좋아요', '함께 세계를 구하러 가요', '즐거운 여행 되시길', '슬퍼하지 마세요', '컨디션 좋은데', '완전 럭키', '졸업 축하해', '걱정 마, 난 괜찮아', '정말 터무니없고, 오만하고 욕심 많은 꿈이었죠', '소원을 빌어보세요'];
/** 상담원식·교훈식 권유 표현 (금지가 아니라 비율 점검용) */
export const COUNSELOR = /천천히|편하게|무리하지|같이 정리|스스로에게|심호흡|숨 한 번|충분히 쉬어|자신을 탓하지|괜찮아질 거예요|감정을 느끼는 건 자연/;

/** 패턴 목록의 구조·품질 문제를 문장으로 모아 반환한다(빈 배열이면 문제 없음). all은 중복 검사 대상 전체. */
export interface LintOptions {
  requireBasisTag?: boolean;
  /** 기본 aemeath */
  characterId?: string;
  /** 그 캐릭터의 원작 대사 복제 검사 목록(기본: 에이메스) */
  originalLines?: readonly string[];
  /** 사용자에게 쓰면 안 되는 호칭 등 추가 금지어 */
  banned?: readonly string[];
}

export function lintPatterns(mine: DialoguePattern[], all: DialoguePattern[], opts: LintOptions = {}): string[] {
  const cid = opts.characterId ?? 'aemeath';
  const originals = opts.originalLines ?? ORIGINAL_LINES;
  const errs: string[] = [];
  const idCount = new Map<string, number>();
  for (const p of all) idCount.set(p.id, (idCount.get(p.id) ?? 0) + 1);
  const respOwner = new Map<string, string>();
  const exOwner = new Map<string, string>();
  for (const p of all) {
    for (const r of p.responses) respOwner.set(r.text, p.id);
    for (const ex of p.inputExamples) if (!ex.startsWith('(')) exOwner.set(ex.replace(/[\s?!.~]/g, ''), p.id);
  }
  const seenResp = new Map<string, string>();
  const seenEx = new Map<string, string>();
  for (const p of all) {
    for (const r of p.responses) {
      if (seenResp.has(r.text) && seenResp.get(r.text) !== p.id + '#') errs.push(`응답 중복: 「${r.text}」 ${seenResp.get(r.text)} / ${p.id}`);
      else if (seenResp.has(r.text)) errs.push(`응답 중복(같은 패턴): 「${r.text}」 ${p.id}`);
      seenResp.set(r.text, p.id);
    }
    for (const ex of p.inputExamples) {
      if (ex.startsWith('(')) continue;
      const key = ex.replace(/[\s?!.~]/g, '');
      const o = seenEx.get(key);
      if (o && o !== p.id && key !== '안녕하세요') errs.push(`입력 예시 중복: 「${ex}」 ${o} / ${p.id}`);
      seenEx.set(key, p.id);
    }
  }
  for (const p of mine) {
    const at = (m: string) => errs.push(`${p.id}: ${m}`);
    if ((idCount.get(p.id) ?? 0) > 1) at('ID 중복');
    if (!new RegExp('^' + cid + '\\.[a-z-]+\\.\\d{3}$').test(p.id) || p.id.split('.')[1] !== p.category) at('ID 형식/분류 불일치');
    if (p.characterId !== cid) at('characterId');
    if (p.review !== 'draft') at('review는 draft여야 함');
    if (!p.intent) at('intent 없음');
    if (!p.inputExamples?.length) at('입력 예시 없음');
    if (!Array.isArray(p.keywords) || !Array.isArray(p.excludeKeywords) || !Array.isArray(p.followUpTopics)) at('keywords/excludeKeywords/followUpTopics 배열 필요');
    if (p.memoryRule !== null) at('memoryRule은 null');
    if (!p.scope || typeof p.scope.direct !== 'boolean' || typeof p.scope.group !== 'boolean') at('scope 형식');
    if (!p.basis?.length) at('basis 없음');
    if (opts.requireBasisTag && !BASIS_TAG.test(p.reviewNote ?? '')) at('reviewNote에 근거 태그 없음');
    if (p.responses.length < 2) at('응답 후보 2개 미만');
    for (const c of p.conditions) if (!CONDITION_FORMAT.test(c)) at(`알 수 없는 조건 형식: ${c}`);
    for (const r of p.responses) {
      if (!EMOTIONS.includes(r.emotion)) at(`감정 값 오류: ${r.emotion}`);
      if (r.text.length <= 4 || r.text.length > 200) at(`응답 길이(5~200자): 「${r.text}」`);
      for (const m of r.text.matchAll(/\{([^}]*)\}/g)) if (m[1] !== 'userName') at(`템플릿 변수 오류: ${m[0]}`);
      if (/당신/.test(r.text)) at(`"당신" 사용(사용자에게 쓰지 않는다): 「${r.text}」`);
      if (/기억해 둘게|잊지 않을게|저장해 둘게|기억할게/.test(r.text)) at(`기억 약속: 「${r.text}」`);
      for (const line of originals) if (r.text.includes(line)) at(`원작 대사 복제 의심: ${line}`);
      for (const w of opts.banned ?? []) if (r.text.includes(w)) at(`금지어 "${w}": 「${r.text}」`);
    }
    if (p.conditions.some((c) => c.startsWith('group:')) && p.scope.direct) at('group 조건 패턴은 scope.direct=false여야 함');
  }
  return errs;
}

export function ratios(list: DialoguePattern[]) {
  const all = list.flatMap((p) => p.responses);
  const n = all.length || 1;
  const count = Object.fromEntries(EMOTIONS.map((e) => [e, all.filter((r) => r.emotion === e).length]));
  return {
    responses: all.length,
    question: all.filter((r) => /[?？]$/.test(r.text.trim())).length / n,
    counselor: all.filter((r) => COUNSELOR.test(r.text)).length / n,
    emotion: count,
  };
}
