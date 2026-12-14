import type { ChatMessage, DialogueDebug, Emotion } from '@/types';
import type { DialoguePattern } from '@/types/characterData';
import type { DialogueEngine, DialogueRequest, DialogueTurn } from './types';
import { pickMockResponders } from './mockEngine';
import { MATCH_THRESHOLD, rank, scorePattern, timeOfDay, type MatchContext } from './matcher';
import { extractUserName, hasNegation, looksLikeQuestion, normalize } from './normalize';
import { analyzeTraits, endsWithPrompt, splitClauses } from './traits';
import { reaskedSlot, withoutReask } from './reask';
import { fallbackKind, type FallbackKind } from './fallback';

export type PatternContent = Readonly<Record<string, readonly DialoguePattern[]>>;

export interface OfflineEngineOptions {
  /** 캐릭터 id → 패턴 목록. 여기에 없는 캐릭터는 fallback 엔진(Mock)이 처리한다. */
  content: PatternContent;
  fallback: DialogueEngine;
  rng?: () => number;
  /** 캐릭터 id → 사용자가 부르는 이름(호칭 제거용). 예: 하이 에이메스 → 하이 */
  callNames?: Readonly<Record<string, readonly string[]>>;
  onDebug?: (debug: DialogueDebug, request: DialogueRequest, speakerId: string) => void;
}

const RECENT_WINDOW = 10; // 중복 방지에 보는 최근 캐릭터 응답 수
const NAME_WINDOW = 3; // 이 안에 사용자 이름을 이미 불렀으면 이름 들어간 변형을 피한다

/** 부르는 말("하이 에이메스", "에이메스야 안녕")의 호칭을 떼어 내용어만 남긴다. 떼고 남는 게 너무 짧으면 그대로 둔다. */
export function stripAddress(input: string, names: readonly string[]): string {
  let t = input;
  for (const n of names) t = t.replace(new RegExp(`(^|\\s)${n}(야|아)?(?=\\s|[~!?.,]|$)`, 'g'), ' ');
  return normalize(t).length >= 2 ? t.trim() : input;
}

const fillTemplate = (text: string, name: string | null) => text.replace(/\{userName\}/g, name ?? '');

function pickResponse(
  pattern: DialoguePattern,
  recent: string[],
  recentForName: string[],
  userName: string | null,
  inputName: string | null,
  avoid: readonly string[],
  rng: () => number,
  kind?: FallbackKind,
): { index: number; text: string } {
  const name = inputName ?? userName;
  const nameRecent = !inputName && !!userName && recentForName.some((t) => t.includes(`${userName}님`));
  const opts = pattern.responses.map((r, index) => {
    const uses = r.text.includes('{userName}');
    return { index, uses, text: fillTemplate(r.text, name) };
  });
  // 매칭 실패 패턴: 실패 종류에 맞는 태그 후보가 있으면 그것만, 없으면 태그 없는 기본 후보만 쓴다
  const tagged = kind ? pattern.responses.map((r, i) => (r.for?.includes(kind) ? i : -1)).filter((i) => i >= 0) : [];
  const plainIdx = pattern.responses.map((r, i) => (r.for?.length ? -1 : i)).filter((i) => i >= 0);
  const scoped = kind && pattern.category === 'fallback' ? (tagged.length ? tagged : plainIdx.length ? plainIdx : null) : null;
  const allowed = opts.filter((o) => (!scoped || scoped.includes(o.index)) && (!o.uses || (!!name && !nameRecent)));
  const base = allowed.length ? allowed : opts.filter((o) => !o.uses || !!name);
  const usable = base.length ? base : opts;
  const notAvoided = usable.filter((o) => !avoid.includes(o.text));
  const pool0 = notAvoided.length ? notAvoided : usable;
  // 최근에 안 쓴 것 우선, 모두 썼다면 가장 오래전에 쓴 것
  const fresh = pool0.filter((o) => !recent.includes(o.text));
  if (fresh.length) return fresh[Math.floor(rng() * fresh.length)]!;
  const age = (t: string) => {
    const i = recent.lastIndexOf(t);
    return i < 0 ? Infinity : recent.length - i; // 작을수록 최근
  };
  return [...pool0].sort((a, b) => age(b.text) - age(a.text))[0]!;
}

export function createOfflineEngine(opts: OfflineEngineOptions): DialogueEngine {
  const rng = opts.rng ?? Math.random;

  const patternTurn = (speakerId: string, patterns: readonly DialoguePattern[], req: DialogueRequest): DialogueTurn => {
    const raw = req.userMessage.text.trim();
    const normalized = normalize(raw);
    const mine = req.history.filter((m: ChatMessage) => m.role === 'character' && m.characterId === speakerId);
    const prev = mine[mine.length - 1];
    const ctx: MatchContext = {
      kind: req.conversation.kind,
      firstConversation: mine.length === 0,
      hasPrevTurn: mine.length > 0,
      timeOfDay: timeOfDay(req.context?.now ?? Date.now()),
    };
    const usable = patterns.filter((p) => p.review !== 'rejected');
    const pool = usable.filter((p) => p.category !== 'fallback');
    const fallbacks = usable.filter((p) => p.category === 'fallback');
    const prevPattern = prev?.patternId ? patterns.find((p) => p.id === prev.patternId) : undefined;
    const targetId = req.userMessage.targetId;
    if (req.conversation.kind === 'group') ctx.group = targetId === speakerId ? 'targeted' : targetId ? 'other' : 'open';
    if (prev)
      ctx.prev = {
        text: prev.text,
        patternId: prev.patternId,
        category: prevPattern?.category,
        asked: prevPattern?.category !== 'fallback' && endsWithPrompt(prev.text),
        rephrasable: !!prevPattern && prevPattern.category !== 'fallback' && prevPattern.responses.length >= 2 && !prevPattern.conditions.some((c) => c.startsWith('rephrase')),
      };
    // 직전이 아니어도 이어지는 후속 대화(recent_pattern)를 위해 최근 3번의 응답 패턴을 기억한다(폴백 제외)
    ctx.recent = mine
      .slice(-3)
      .map((m) => m.patternId)
      .filter((id): id is string => !!id && patterns.find((p) => p.id === id)?.category !== 'fallback')
      .reverse();
    const names = opts.callNames?.[speakerId] ?? [];
    const evaluate = (input: string) => {
      const text = stripAddress(input, names);
      // 말의 대상(에이메스 자신인지)은 호칭을 떼기 전 입력으로 판단한다("에이메스 졸려?"는 에이메스에게 묻는 말)
      const traits = { ...analyzeTraits(text), aboutChar: analyzeTraits(input).aboutChar };
      return rank(pool.map((p) => scorePattern(p, text, ctx, traits)));
    };

    let ranked = evaluate(raw);
    const notes: string[] = [];
    let focus: string | null = null;

    // 복합 의도: 절을 나눠 현재 요청(또는 현재 상태)을 담은 절을 우선한다. 임계값은 낮추지 않는다.
    const clauses = splitClauses(raw);
    if (clauses.length > 1) {
      const evals = clauses.map((c) => ({ c, ranked: evaluate(c.text) }));
      const eligible = evals.filter((e) => !e.c.stale && (e.ranked[0]?.score ?? 0) >= MATCH_THRESHOLD);
      const requests = eligible.filter((e) => e.c.role === 'request');
      const bestOf = (list: typeof eligible) => list.reduce((a, b) => (b.ranked[0]!.score >= a.ranked[0]!.score ? b : a));
      // 요청이 없으면 감정·상태 표현이 담긴 절을 우선("일이 끝났는데 기분이 별로야"에서 기분), 없으면 가장 점수가 높은 절
      const semantic = eligible.filter((e) => e.ranked[0]!.semantic && e.c.role === 'statement');
      const pick = requests.length ? bestOf(requests) : semantic.length ? bestOf(semantic) : eligible.length ? bestOf(eligible) : undefined;
      const wholeScore = ranked[0]?.score ?? 0;
      const wholeSemantic = !!ranked[0]?.semantic;
      notes.push(`절 분리: ${clauses.map((c) => `「${c.text}」${c.stale ? '(지난 일·대비 절)' : ''}`).join(' / ')}`);
      const pickTop = pick?.ranked[0];
      // 상태·행동 조건이 2개 이상 겹친 문장 전체 해석("이미 먹었는데 또 배고파")은 절 하나로 줄이지 않는다
      const keepWhole = wholeSemantic && (ranked[0]?.semHits ?? 0) >= 2;
      // 문장 전체가 한 패턴에 확실히 맞는데(≥0.85) 요청 절 하나만 고르면 나머지 내용을 버리게 되므로, 전체가 요청 절보다 확실히 높으면 전체를 유지한다.
      const wholeBeatsRequest = requests.length > 0 && !wholeSemantic && wholeScore >= 0.85 && wholeScore >= (pickTop?.score ?? 0) + 0.05;
      if (wholeBeatsRequest) notes.push('문장 전체 해석이 요청 절보다 확실해 절 분리를 쓰지 않음');
      const useClause = (requests.length > 0 && !wholeBeatsRequest) || (!keepWhole && (semantic.length > 0 ? !wholeSemantic || (pickTop?.semHits ?? 0) > (ranked[0]?.semHits ?? 0) : (pickTop?.score ?? 0) > wholeScore));
      if (pick && useClause) {
        ranked = pick.ranked;
        focus = pick.c.text;
        notes.push(`${requests.length ? '요청 절 우선' : '현재 상태 절 우선'}: 「${focus}」 기준으로 매칭`);
      }
    }

    // 범용 맞장구(구조 조건만으로 성립하는 패턴)를 직전에도 썼다면, 임계값 이상인 다른 후보가 있을 때 그쪽을 우선한다.
    const isGeneric = (c: (typeof ranked)[number]) => c.pattern.conditions.includes('structural') && c.pattern.keywords.length === 0 && !c.semantic;
    let best = ranked[0];
    if (best && isGeneric(best) && ctx.prev?.patternId === best.pattern.id) {
      const alt = ranked.find((c) => c.pattern.id !== best!.pattern.id && c.score >= MATCH_THRESHOLD && !(isGeneric(c) && ctx.prev?.patternId === c.pattern.id));
      if (alt) {
        notes.push(`범용 맞장구 연속 반복 방지: ${best.pattern.id} 대신 ${alt.pattern.id}`);
        best = alt;
      }
    }
    let chosen: DialoguePattern | undefined;
    const score = best?.score ?? 0;
    let reason: DialogueDebug['reason'] = 'match';
    let fbKind: FallbackKind | undefined;
    let nameIntro: string | null = null;
    let usedContext = false;

    if (best && best.score >= MATCH_THRESHOLD) {
      chosen = best.pattern;
      nameIntro = best.nameIntro;
      usedContext = best.usedContext;
      notes.push(...best.notes);
    } else {
      // 확실히 해석할 수 없으면 상황을 단정하지 않고 재질문/모르는 정보 응답을 쓴다.
      const negated = ranked.some((s) => s.negated) || (hasNegation(normalized) && !best);
      const ask = fallbacks.find((p) => p.intent.includes('재질문')) ?? fallbacks[0];
      const unknown = fallbacks.find((p) => p.intent.includes('모르는')) ?? ask;
      if (negated) {
        chosen = ask;
        reason = 'fallback-negated';
      } else if (looksLikeQuestion(raw)) {
        chosen = unknown;
        reason = 'fallback-question';
      } else {
        chosen = ask;
        reason = 'fallback-low-score';
      }
      notes.push(`최고 점수 ${score.toFixed(2)} < 임계값 ${MATCH_THRESHOLD}`);
      fbKind = fallbackKind(normalized, analyzeTraits(stripAddress(raw, names)), !!ctx.prev, looksLikeQuestion(raw));
      fbKind = analyzeTraits(raw).aboutChar && looksLikeQuestion(raw) && fbKind === 'plain' ? 'char' : fbKind;
      notes.push(`매칭 실패 종류: ${fbKind}`);
    }

    if (!chosen) {
      // 폴백 패턴조차 없으면 비어 있는 응답 대신 최소 문구
      const debug: DialogueDebug = {
        engine: 'offline-patterns',
        patternId: null,
        intent: null,
        score,
        threshold: MATCH_THRESHOLD,
        responseId: null,
        emotion: 'neutral',
        matchFailed: true,
        reason: 'fallback-low-score',
        usedContext: false,
        focus: null,
        normalized,
        candidates: [],
        notes: ['폴백 패턴 없음'],
      };
      opts.onDebug?.(debug, req, speakerId);
      return { speakerId, text: '음, 잘 이해하지 못했어요. 다시 한번 말해 줄래요?', emotion: 'neutral', mock: false, debug };
    }

    const recentTexts = mine.slice(-RECENT_WINDOW).map((m) => m.text);
    const userName = req.context?.userName?.trim() || null;
    const inputName = nameIntro ?? (chosen.inputExamples.some((e) => e.includes('{userName}')) ? extractUserName(raw) : null);
    // 이미 제공한 정보를 다시 묻는 후보(예: 음식을 말했는데 뭐 먹었냐고 묻기)는 피한다
    const userTexts = req.history.filter((m: ChatMessage) => m.role === 'user').slice(-6).map((m) => m.text);
    const reaskCtx = { userName: inputName ?? userName };
    const reaskAvoid = chosen.responses.map((r) => fillTemplate(r.text, inputName ?? userName)).filter((t) => reaskedSlot(t, userTexts, reaskCtx));
    let picked = pickResponse(
      chosen,
      recentTexts,
      mine.slice(-NAME_WINDOW).map((m) => m.text),
      userName,
      inputName,
      [...(req.context?.avoidTexts ?? []), ...reaskAvoid],
      rng,
      fbKind,
    );
    const slot = reaskedSlot(picked.text, userTexts, reaskCtx);
    if (slot) {
      const stripped = withoutReask(picked.text);
      if (stripped) {
        picked = { ...picked, text: stripped };
        notes.push(`재질문 방지(${slot}): 이미 말한 정보를 다시 묻는 문장을 뺌`);
      }
    } else if (reaskAvoid.length) notes.push('재질문 방지: 이미 말한 정보를 다시 묻는 응답 후보를 피함');
    let emotion: Emotion = chosen.responses[picked.index]!.emotion;
    // 직전 응답을 다른 표현으로 다시 말해 달라는 요청: 새 내용을 만들지 않고 직전 패턴의 다른 응답 후보를 쓴다.
    // responses[0]은 다시 말할 내용이 없을 때의 단독 응답, responses[1..]은 앞에 붙이는 짧은 말머리.
    const rephrase = chosen.conditions.includes('rephrase') ? 'other' : chosen.conditions.includes('rephrase-short') ? 'short' : null;
    if (rephrase) {
      const src = ctx.prev?.rephrasable && prevPattern ? prevPattern.responses.filter((x) => !x.text.includes('{userName}')) : [];
      const pool2 = src.filter((x) => x.text !== prev?.text);
      const alt = rephrase === 'short' ? [...src].sort((a, b) => a.text.length - b.text.length)[0] : pool2[Math.floor(rng() * pool2.length)];
      const leads = chosen.responses.slice(1);
      if (alt && leads.length) {
        const li = Math.floor(rng() * leads.length) + 1;
        picked = { index: li, text: `${chosen.responses[li]!.text} ${alt.text}` };
        emotion = alt.emotion;
        usedContext = true;
        notes.push(`직전 패턴(${prevPattern!.id})의 다른 응답 후보를 다시 말함(${rephrase})`);
      } else picked = { index: 0, text: chosen.responses[0]!.text };
      if (!(alt && leads.length)) emotion = chosen.responses[0]!.emotion;
    }
    // 직전 응답을 그대로 다시 말해 달라는 요청: 새 문장을 만들지 않고 직전 응답 원문을 말머리와 함께 반복한다.
    // (재설명 요청 rephrase는 다른 표현을 쓰고, 반복 요청은 같은 문장을 쓴다.) 직전이 이 패턴의 반복이었다면 그 원본을 쓴다.
    if (chosen.conditions.includes('repeat-prev')) {
      const original = [...mine].reverse().find((m) => m.patternId !== chosen!.id && patterns.find((p) => p.id === m.patternId)?.category !== 'fallback');
      const leads = chosen.responses.slice(1);
      if (original && leads.length) {
        const li = Math.floor(rng() * leads.length) + 1;
        picked = { index: li, text: `${chosen.responses[li]!.text} ${original.text}` };
        emotion = original.emotion ?? chosen.responses[li]!.emotion;
        usedContext = true;
        notes.push('직전 응답을 그대로 반복(repeat-prev)');
      } else {
        picked = { index: 0, text: chosen.responses[0]!.text };
        emotion = chosen.responses[0]!.emotion;
      }
    }
    const debug: DialogueDebug = {
      engine: 'offline-patterns',
      patternId: chosen.id,
      intent: chosen.intent,
      score: Number(score.toFixed(3)),
      threshold: MATCH_THRESHOLD,
      responseId: `${chosen.id}#${picked.index + 1}`,
      emotion,
      matchFailed: reason !== 'match',
      reason,
      usedContext,
      focus,
      normalized,
      candidates: ranked.slice(0, 3).map((s) => ({ patternId: s.pattern.id, score: Number(s.score.toFixed(3)) })),
      notes,
    };
    opts.onDebug?.(debug, req, speakerId);
    return { speakerId, text: picked.text, emotion, mock: false, patternId: chosen.id, debug };
  };

  return {
    respond(req: DialogueRequest): DialogueTurn[] {
      const speakers = pickMockResponders(req.conversation.participantIds, req.userMessage.targetId, req.conversation.kind);
      return speakers.flatMap((speakerId) => {
        const patterns = opts.content[speakerId];
        if (patterns?.length) return [patternTurn(speakerId, patterns, req)];
        // 콘텐츠가 없는 캐릭터는 기존 Mock 응답을 유지한다
        return opts.fallback
          .respond({ ...req, conversation: { ...req.conversation, kind: 'direct', participantIds: [speakerId] } })
          .slice(0, 1);
      });
    },
  };
}
