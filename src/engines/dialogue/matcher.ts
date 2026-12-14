import type { ConversationKind } from '@/types';
import type { DialoguePattern } from '@/types/characterData';
import { compact, extractUserName, hasNegation, isNegatedAt, normalize, similarity } from './normalize';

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
}

export function timeOfDay(ms: number): TimeOfDay {
  const h = new Date(ms).getHours();
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

/** 패턴 하나에 대한 입력 적합도 (0~1). 예시 문장 유사도 + 키워드 적중 + 부정/제외/조건 처리. */
export function scorePattern(pattern: DialoguePattern, raw: string, ctx: MatchContext): ScoredPattern {
  const norm = normalize(raw);
  const out: ScoredPattern = { pattern, score: 0, negated: false, nameIntro: null, notes: [] };
  const ban = (why: string): ScoredPattern => ({ ...out, score: 0, excluded: why });

  if (ctx.kind === 'direct' && !pattern.scope.direct) return ban('scope:direct 아님');
  if (ctx.kind === 'group' && !pattern.scope.group) return ban('scope:group 아님');

  // 조건
  let bonus = 0;
  for (const cond of pattern.conditions) {
    const time = /^time:([a-z]+)/.exec(cond);
    if (cond === 'first_conversation') {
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
    let s = similarity(norm, ne);
    if (ce.length >= 3 && compactNorm.includes(ce)) s = Math.max(s, 0.9);
    else if (compactNorm.length >= 3 && ce.includes(compactNorm)) s = Math.max(s, 0.8);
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
  const seen = new Set<string>();
  for (const k of pattern.keywords) {
    const nk = normalize(k);
    if (!nk || seen.has(nk)) continue;
    const idx = norm.indexOf(nk);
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
  }
  const coverage = compactNorm.length ? Math.min(1, validChars / compactNorm.length) : 0;
  const kw = valid ? Math.min(0.95, 0.35 + 0.4 * coverage + 0.1 * (valid - 1)) : 0;

  let score = Math.max(ex, kw);
  if (ex >= 0.4 && kw >= 0.4) score += 0.05;
  out.score = Math.min(1, score + (score > 0 ? bonus : 0));
  return out;
}

export function rank(scored: ScoredPattern[]): ScoredPattern[] {
  return scored
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => !s.excluded && s.score > 0)
    .sort((a, b) => b.s.score - a.s.score || a.i - b.i)
    .map(({ s }) => s);
}
