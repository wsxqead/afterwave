import type { ConversationKind } from '@/types';
import type { DialoguePattern } from '@/types/characterData';
import { compact, contentStats, extractUserName, hasNegation, isNegatedAt, normalize, similarity } from './normalize';
import { analyzeTraits, type Traits } from './traits';
import { detectAct, detectStates, type ActName, type Aspect, type StateName } from './states';

/** 상태 극성: 입력의 상태와 패턴이 다루는 상태의 극성이 반대이면(예: 피곤하다는 말에 기쁜 소식 응답) 그 패턴은 후보에서 뺀다. */
const NEG_STATES: ReadonlySet<StateName> = new Set(['anger', 'tired', 'pain', 'sad', 'anxious', 'lonely', 'bored', 'ashamed', 'lowmood', 'disappointed', 'stuffy', 'lethargic', 'insomnia']);
const POS_STATES: ReadonlySet<StateName> = new Set(['joy', 'comfy', 'relieved', 'excited']);
interface PatternStates { pos: boolean; neg: boolean; names: Set<StateName> }
const polarityCache = new WeakMap<DialoguePattern, PatternStates>();
/** 패턴이 다루는 상태의 극성: 입력 예시와 키워드에서 감지된 상태로 판단(패턴 데이터에서 계산하므로 캐릭터와 무관). */
function patternPolarity(pattern: DialoguePattern): PatternStates {
  let v = polarityCache.get(pattern);
  if (!v) {
    v = { pos: false, neg: false, names: new Set() };
    for (const text of [...pattern.inputExamples, ...pattern.keywords]) {
      for (const [name, hit] of detectStates(normalize(text))) {
        if (!hit.pos) continue;
        v.names.add(name);
        if (POS_STATES.has(name)) v.pos = true;
        if (NEG_STATES.has(name)) v.neg = true;
      }
    }
    polarityCache.set(pattern, v);
  }
  return v;
}

/** 이 점수 미만이면 매칭 실패로 보고 억지로 관련 없는 응답을 내지 않는다. */
export const MATCH_THRESHOLD = 0.6;

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export interface MatchContext {
  kind: ConversationKind;
  /** 이 캐릭터가 이 대화에서 아직 한 번도 응답하지 않았음 */
  firstConversation: boolean;
  /** 이 캐릭터의 직전 응답이 있음 */
  hasPrevTurn: boolean;
  timeOfDay: TimeOfDay;
  /** 이 캐릭터의 직전 응답 정보(없으면 undefined). 후속 대화 문맥 조건에 쓴다. */
  prev?: { text: string; patternId?: string; category?: string; asked: boolean; rephrasable?: boolean };
  /** 이 캐릭터의 최근 응답 패턴 id(최신순, 폴백 제외, 최대 3개). 직전이 아니어도 이어지는 후속 대화에 쓴다 */
  recent?: readonly string[];
  /** 단체방에서 사용자가 지목한 상대: 이 캐릭터(targeted) / 다른 캐릭터(other) / 지목 없음(open) */
  group?: 'targeted' | 'other' | 'open';
}

export interface ScoredPattern {
  pattern: DialoguePattern;
  score: number;
  /** 제외된 이유(범위·조건·제외 키워드). 제외되면 후보에서 빠진다. */
  excluded?: string;
  /** 부정 표현 때문에 무시된 키워드가 있음 */
  negated: boolean;
  /** 사용자가 이름을 알려 주는 입력으로 감지됨 */
  nameIntro: string | null;
  notes: string[];
  /** 직전 응답·답변 유형 같은 문맥 조건이 점수에 쓰였음 */
  usedContext: boolean;
  /** 문맥 조건(직전 응답·패턴·분류) 충족 수. 같은 점수일 때 더 문맥에 맞는 패턴을 고르는 데 쓴다 */
  ctxHits: number;
  /** 상태·행동 조건(state:/act:)으로 성립한 패턴 */
  semantic: boolean;
  /** 충족한 조건 수(구체적인 패턴이 같은 점수의 덜 구체적인 패턴보다 우선하도록) */
  condHits: number;
  /** 충족한 상태·행동·일정 조건 수 */
  semHits: number;
  /** 입력이 예시와 (어미를 뗀 뒤) 글자 그대로 같음 */
  exact: boolean;
  /** 충족한 상태 조건 중 가장 나중에 말한 위치(여러 상태가 섞인 문장에서 나중에 말한 상태를 우선) */
  statePos: number;
  /** 입력에서 감지된 상태 중 이 패턴이 다루는 상태의 수(한 문장에 상태가 여럿일 때 더 많이 설명하는 패턴 우선) */
  stateCover: number;
}

/** 구조 조건(structural)만으로 성립하는 패턴의 기본 점수. 예시·키워드로 잘 맞는 패턴(≥0.7)은 이보다 우선한다. */
const STRUCTURAL_BASE = 0.66;
const STRUCTURAL_CONTEXT_BONUS = 0.06;

/** 부정 꼬리("~하지 않아", "안", "못")를 뗀 내용어. 너무 짧으면 빈 문자열(비교하지 않음). */
export function stripNegation(norm: string): string {
  const t = norm
    .replace(/(하)?지(는|도|만)?\s?(않|못)\S*/g, ' ')
    .replace(/(^|\s)(안|못)\s?/g, ' ')
    .replace(/않\S*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return compact(t).length >= 2 ? t : '';
}

export function timeOfDay(ms: number): TimeOfDay {
  const h = new Date(ms).getHours();
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

/** 패턴 하나에 대한 입력 적합도 (0~1). 예시 문장 유사도 + 키워드 적중 + 부정/제외/조건 처리. */
export function scorePattern(pattern: DialoguePattern, raw: string, ctx: MatchContext, traitsIn?: Traits): ScoredPattern {
  const norm = normalize(raw);
  const traits = traitsIn ?? analyzeTraits(raw);
  const out: ScoredPattern = { pattern, score: 0, negated: false, nameIntro: null, notes: [], usedContext: false, ctxHits: 0, semantic: false, condHits: 0, semHits: 0, exact: false, statePos: -1, stateCover: 0 };
  const ban = (why: string): ScoredPattern => ({ ...out, score: 0, excluded: why });

  if (ctx.kind === 'direct' && !pattern.scope.direct) return ban('scope:direct 아님');
  if (ctx.kind === 'group' && !pattern.scope.group) return ban('scope:group 아님');

  // 조건
  let bonus = 0;
  let structural = false;
  let contextHits = 0;
  let semHits = 0;
  const states = detectStates(norm);
  // 작별 인사 문장의 "즐거웠어요" 같은 말은 감정 보고가 아니라 인사말이다. 발화 목적(작별)이 감정 감지보다 우선한다.
  if (traits.farewell) for (const n of ['joy', 'comfy', 'relieved', 'excited', 'touched'] as StateName[]) states.delete(n);
  const act = detectAct(norm);
  const conds = pattern.conditions;
  // 에이메스 자신에 대한 말("너 피곤해?")은 사용자 상태 패턴이 받지 않는다. 에이메스 상태 패턴은 subj:char를 명시한다.
  if (traits.aboutChar && !conds.includes('subj:char') && conds.some((c) => /^state:/.test(c))) return ban('말의 대상이 캐릭터 자신(사용자 상태 패턴 제외)');
  for (const cond of pattern.conditions) {
    const time = /^time:([a-z]+)/.exec(cond);
    const prevPattern = /^prev_pattern:(.+)$/.exec(cond);
    const recentPattern = /^recent_pattern:(.+)$/.exec(cond);
    const prevCategory = /^prev_category:(.+)$/.exec(cond);
    const utter = /^utter:([a-z-]+)$/.exec(cond);
    const tense = /^tense:([a-z-]+)$/.exec(cond);
    const stateC = /^state(\??):([a-z]+)(-neg)?$/.exec(cond);
    const actC = /^act:([a-z]+):([a-z]+)$/.exec(cond);
    const groupC = /^group:([a-z]+)$/.exec(cond);
    if (stateC) {
      const h = states.get(stateC[2] as StateName);
      // 에이메스 자신의 상태를 묻는 질문(subj:char)은 "외롭지 않아?"처럼 부정형으로 물어도 같은 상태를 묻는 것이다
      const askedAboutChar = conds.includes('subj:char') && traits.aboutChar && traits.question;
      const ok = stateC[3] ? !!h && h.neg && !h.pos : !!h && (h.pos || (askedAboutChar && h.neg));
      // state?: 는 선택 조건 — 충족하면 상태 패턴으로 점수를 받고, 아니어도 예시·키워드로 평가된다
      if (!ok && !stateC[1]) return ban(`조건: ${cond} 불충족`);
      if (ok) {
        semHits++;
        out.statePos = Math.max(out.statePos, h?.last ?? -1);
      }
    } else if (cond === 'subj:char') {
      if (!traits.aboutChar) return ban('조건: subj:char 불충족(캐릭터 자신에 대한 말이 아님)');
      contextHits++;
    } else if (recentPattern) {
      if (!ctx.recent?.some((id) => recentPattern[1]!.split('|').includes(id))) return ban('조건: recent_pattern 불충족');
      contextHits++;
    } else if (actC) {
      if (!act || act.act !== (actC[1] as ActName) || act.aspect !== (actC[2] as Aspect)) return ban(`조건: ${cond} 불충족`);
      semHits++;
    } else if (groupC) {
      // group:open — 지목이 없거나, 지목이 이 캐릭터인 채로 "다들" 하고 말하는 경우(화면의 지목 버튼이 켜져 있을 수 있음)
      const okGroup = groupC[1] === 'open' ? ctx.group === 'open' || ctx.group === 'targeted' : ctx.group === groupC[1];
      if (!okGroup) return ban(`조건: ${cond} 불충족`);
      contextHits++;
    } else if (cond === 'prev_rephrasable') {
      if (!ctx.prev?.rephrasable) return ban('조건: 다시 설명할 직전 응답 없음');
      contextHits++;
    } else if (cond === 'kw:strong') {
      // 점수 계산용 표지
    } else if (cond === 'rephrase' || cond === 'rephrase-short' || cond === 'repeat-prev') {
      // 엔진 동작 표지(직전 응답을 다른 표현으로·그대로 다시 말함). 점수에는 영향 없음.
      // 다만 "다시 말해 줘"류의 요청이므로 서술문("연습 한 번 더 해야겠다")이 키워드만으로 이 패턴을 고르지는 못한다(Phase 5-A).
      if (!traits.request && !traits.question && !traits.desire) return ban('조건: 다시 말해 달라는 요청·질문이 아닌 서술');
    } else if (cond === 'structural') {
      structural = true;
    } else if (cond === 'prev_asked') {
      if (!ctx.prev?.asked) return ban('조건: prev_asked 불충족(직전 응답이 질문이 아님)');
      contextHits++;
    } else if (prevPattern) {
      if (!ctx.prev?.patternId || !prevPattern[1]!.split('|').includes(ctx.prev.patternId)) return ban('조건: prev_pattern 불충족');
      contextHits += 2; // 직전 패턴이 정확히 일치하는 조건은 prev_asked보다 구체적이다
    } else if (prevCategory) {
      if (!ctx.prev?.category || !prevCategory[1]!.split('|').includes(ctx.prev.category)) return ban('조건: prev_category 불충족');
      contextHits++;
    } else if (utter) {
      const ok: Record<string, boolean> = {
        yes: traits.yes,
        no: traits.no,
        unsure: traits.unsure,
        'ask-back': traits.askBack,
        ack: traits.ack,
        dismiss: traits.dismiss,
        question: traits.question,
        statement: traits.statement,
        past: traits.past && traits.statement,
        cause: traits.cause && traits.statement,
        'past-ref': traits.past && traits.pastRef && traits.statement,
        progressive: traits.progressive && traits.statement,
        future: traits.future && traits.statement,
        self: !traits.third,
        third: traits.third && traits.statement,
        upcoming: traits.upcoming && !traits.past && traits.statement,
        why: traits.why,
        really: traits.really,
        'then-what': traits.thenWhat,
        which: traits.which,
        metoo: traits.metoo,
        disagree: traits.disagree,
        'agree-seek': traits.agreeSeek,
        preference: traits.preference && traits.statement,
        like: traits.like,
        dislike: traits.dislike,
        yesno: traits.yesno,
      };
      if (!ok[utter[1]!]) return ban(`조건: utter:${utter[1]} 불충족`);
      // 직전 대화에 기대는 짧은 말 유형(예·아니·너는?·왜? …)은 문맥 조건으로 센다
      if (['yes', 'no', 'unsure', 'ask-back', 'ack', 'dismiss', 'why', 'really', 'then-what', 'which', 'metoo', 'like', 'dislike', 'disagree', 'agree-seek'].includes(utter[1]!)) contextHits++;
      // 일정·지난 일·이유 같은 내용 조건은 상태 조건과 함께 쓰일 때 더 구체적인 의미로 본다
      if (semHits > 0 || conds.some((c) => c.startsWith('state')) ) if (['upcoming', 'past-ref', 'cause'].includes(utter[1]!)) semHits++;
    } else if (tense) {
      // tense:not-past-ref — 어제·아까 등 지난 일을 가리키는 표현이 있으면 현재 상태 패턴에서 제외
      if (tense[1] === 'not-past-ref' && traits.pastRef) return ban('조건: 지난 일을 가리키는 표현(현재 상태 패턴 제외)');
    } else if (cond === 'first_conversation') {
      if (!ctx.firstConversation) return ban('조건: first_conversation 불충족');
      bonus += 0.02;
    } else if (cond === 'prev_turn_exists') {
      if (!ctx.hasPrevTurn) return ban('조건: prev_turn_exists 불충족');
    } else if (cond === 'returning_user') {
      out.notes.push('returning_user: 기억 저장 전이라 무시');
    } else if (cond === 'relationship.stage == new') {
      // 현재는 항상 새로운 관계
    } else if (time) {
      if (time[1] === ctx.timeOfDay) bonus += 0.03;
    } else out.notes.push(`알 수 없는 조건 무시: ${cond}`);
  }

  // 제외 키워드
  const compactNorm = compact(norm);
  for (const ek of pattern.excludeKeywords) {
    const n = normalize(ek);
    if (n && (norm.includes(n) || compactNorm.includes(compact(n)))) return ban(`제외 키워드: ${ek}`);
  }

  // 입력 예시 유사도
  let ex = 0;
  let exNegated = false;
  const name = extractUserName(raw);
  for (const example of pattern.inputExamples) {
    if (example.startsWith('(')) continue; // 폴백용 설명 문구
    if (example.includes('{userName}')) {
      if (name && ex < 0.92) {
        ex = 0.92;
        out.nameIntro = name;
        exNegated = false;
      }
      continue;
    }
    const ne = normalize(example);
    const ce = compact(ne);
    // 입력·예시가 둘 다 부정문이면 "~지 않아" 꼬리가 유사도를 부풀리지 않도록 내용어끼리 비교한다.
    const bothNegated = hasNegation(ne) && hasNegation(norm);
    let s = bothNegated ? similarity(stripNegation(norm), stripNegation(ne)) : similarity(norm, ne);
    if (ce.length >= 3 && compactNorm.includes(ce)) s = Math.max(s, 0.9);
    else if (compactNorm.length >= 4 && ce.includes(compactNorm)) s = Math.max(s, 0.8);
    if (s >= 1) out.exact = true;
    if (s > ex) {
      ex = s;
      exNegated = hasNegation(ne);
    }
  }
  if (ex > 0 && hasNegation(norm) && !exNegated) {
    ex *= 0.6;
    out.notes.push('부정 표현 감지: 예시 유사도 감점');
    out.negated = true;
  }

  // 키워드
  let validChars = 0;
  let valid = 0;
  let longest = 0;
  const seen = new Set<string>();
  for (const k of pattern.keywords) {
    const nk = normalize(k);
    // 정규화로 한 글자로 줄어든 키워드("하하하"→"하")는 거의 모든 문장에 걸리므로 쓰지 않는다(Phase 5-A).
    if (!nk || compact(nk).length < 2 || seen.has(nk)) continue;
    let idx = norm.indexOf(nk);
    // 짧은 키워드(3자 이하)가 다른 단어의 중간에 걸린 부분 문자열("만들어줄까"의 "들어줄")은 키워드 적중으로 세지 않는다.
    // 단어 시작에서 나타나는 출현이 없을 때만 무시한다.
    if (idx > 0 && !nk.includes(' ') && compact(nk).length <= 3) {
      let j = idx;
      while (j > 0 && norm[j - 1] !== ' ') j = norm.indexOf(nk, j + 1);
      if (j < 0) {
        out.notes.push(`단어 중간 부분 문자열 키워드 무시: ${k}`);
        continue;
      }
      idx = j;
    }
    if (idx >= 0) {
      if (isNegatedAt(norm, idx, nk.length)) {
        out.negated = true;
        out.notes.push(`키워드 부정됨: ${k}`);
        continue;
      }
    } else if (!compactNorm.includes(compact(nk))) continue;
    seen.add(nk);
    valid++;
    validChars += compact(nk).length;
    longest = Math.max(longest, compact(nk).length);
  }
  // 분모는 조사·군말·호칭을 뺀 내용어 길이다("에이메스랑 더 친해지고 싶어"에서 호칭·부사 때문에 점수가 깎이지 않게).
  const cs = contentStats(norm);
  const denom = Math.max(2, Math.min(compactNorm.length, cs.chars));
  const coverage = compactNorm.length ? Math.min(1, validChars / denom) : 0;
  // 길고 구체적인 키워드(3자 이상)는 문장이 길어도 의도를 잘 드러내므로 소폭 가산한다. 임계값은 그대로.
  const specificity = Math.min(0.2, 0.05 * Math.max(0, longest - 2));
  let kw = valid ? Math.min(0.95, 0.35 + 0.4 * coverage + 0.1 * (valid - 1) + specificity) : 0;
  // kw:strong — 작성자가 "키워드 자체가 의도를 분명히 드러낸다"고 표시한 패턴. 문장이 길어도 키워드 한 개로 임계값을 넘는다.
  if (valid && pattern.conditions.includes('kw:strong')) kw = Math.max(kw, Math.min(0.9, 0.62 + 0.3 * coverage));
  // 제3자 이야기(utter:third) 패턴은 주어가 이미 영역을 좁혀 주므로 키워드 점수를 보강한다
  if (valid && pattern.conditions.includes('utter:third')) kw = Math.min(0.95, kw + 0.2);

  let score = Math.max(ex, kw);
  if (ex >= 0.4 && kw >= 0.4) score += 0.05;
  if (semHits > 0) {
    const base = Math.min(0.95, 0.86 + 0.08 * (semHits - 1));
    if (base > score) {
      score = base;
      out.notes.push(`상태·행동 조건 ${semHits}개로 선택`);
    }
    out.semantic = true;
    out.semHits = semHits;
  }
  if (structural) {
    // 범용 맞장구 같은 구조 패턴은 내용어가 많은 입력(구체적인 이야기)을 가로채지 않도록 점수를 낮춘다.
    const rich = Math.max(0, cs.tokens - 4);
    const base = STRUCTURAL_BASE + STRUCTURAL_CONTEXT_BONUS * Math.min(2, contextHits) - Math.min(0.12, 0.03 * rich);
    if (base > score) {
      score = base;
      out.usedContext = true;
      out.notes.push(`구조·문맥 조건으로 선택(문맥 조건 ${contextHits}개 충족)`);
    }
  }
  // 직전 응답이 있어야 성립하는 구조 패턴(짧은 대답·되묻기 등)은 점수와 무관하게 문맥을 쓴 것으로 표시한다.
  if (score > 0 && (contextHits > 0 || pattern.conditions.includes('prev_turn_exists'))) out.usedContext = true;
  if (conds.includes('repeat-prev') && !ctx.prev) out.notes.push('repeat-prev: 다시 말할 직전 응답 없음');
  // 예시 형태 호환: 예시가 거의 전부 질문형인 패턴이 서술 입력을, 거의 전부 완료형인 패턴이 진행·예정 입력을 받으면 감점한다.
  if (!out.semantic && !structural && !out.exact && score > 0 && !conds.some((c) => c.startsWith('utter:'))) {
    const f = patternForm(pattern);
    if (f.q >= 0.8 && traits.statement && !traits.request) {
      score *= 0.8;
      out.notes.push('예시는 질문형인데 입력은 서술: 감점');
    } else if (f.past >= 0.8 && (traits.progressive || traits.future) && !traits.past) {
      score *= 0.85;
      out.notes.push('예시는 완료형인데 입력은 진행·예정: 감점');
    }
  }
  // 상태 극성 충돌: 상태 조건으로 선택된 패턴이 아니라면, 입력의 상태와 반대 극성만 다루는 패턴은 제외한다.
  if (!out.semantic && score > 0) {
    let inPos = false;
    let inNeg = false;
    for (const [name, hit] of states) {
      if (!hit.pos) continue;
      if (POS_STATES.has(name)) inPos = true;
      if (NEG_STATES.has(name)) inNeg = true;
    }
    const pp = patternPolarity(pattern);
    if ((inNeg && !inPos && pp.pos && !pp.neg) || (inPos && !inNeg && pp.neg && !pp.pos)) return ban('상태 극성 충돌(입력과 반대되는 감정을 다루는 패턴)');
  }
  {
    const names = new Set<StateName>();
    for (const c of conds) {
      const m = /^state\??:([a-z]+)(-neg)?$/.exec(c);
      if (m) names.add(m[1] as StateName);
    }
    for (const n of patternPolarity(pattern).names) names.add(n);
    let cover = 0;
    for (const [n, h] of states) if ((h.pos || (h.neg && conds.some((c) => c === `state:${n}-neg`))) && names.has(n)) cover++;
    out.stateCover = cover;
  }
  out.ctxHits = contextHits;
  out.condHits = pattern.conditions.filter((c) => !['structural', 'kw:strong', 'prev_turn_exists'].includes(c) && !c.startsWith('time:')).length;
  out.score = Math.min(1, score + (score > 0 ? bonus : 0));
  return out;
}

const formCache = new WeakMap<DialoguePattern, { q: number; past: number }>();
/** 패턴 예시의 형태(질문형·완료형 비율). 패턴 데이터에서 계산하므로 캐릭터와 무관하다. */
function patternForm(pattern: DialoguePattern): { q: number; past: number } {
  let f = formCache.get(pattern);
  if (!f) {
    const ex = pattern.inputExamples.filter((e) => !e.startsWith('(') && !e.includes('{userName}'));
    const ts = ex.map((e) => analyzeTraits(e));
    const n = ts.length || 1;
    f = { q: ts.filter((t) => t.question).length / n, past: ts.filter((t) => t.past && t.statement).length / n };
    formCache.set(pattern, f);
  }
  return f;
}

const eff = (s: ScoredPattern) => s.score + (s.semantic && s.score < 0.95 ? 0.08 * Math.max(1, s.semHits) : 0) + (s.exact ? 0.05 : 0);

export function rank(scored: ScoredPattern[]): ScoredPattern[] {
  return scored
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => !s.excluded && s.score > 0)
    // 감정·행동 상태 조건으로 성립한 패턴은 같은 문장의 일정·행동 키워드 패턴보다 우선한다(단, 예시와 정확히 일치하는 1.0 패턴은 제외)
    .sort((a, b) => eff(b.s) - eff(a.s) || b.s.ctxHits - a.s.ctxHits || b.s.stateCover - a.s.stateCover || b.s.condHits - a.s.condHits || b.s.statePos - a.s.statePos || a.i - b.i)
    .map(({ s }) => s);
}
