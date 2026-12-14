import type { ChatMessage, DialogueDebug, Emotion } from '@/types';
import type { DialoguePattern } from '@/types/characterData';
import type { DialogueEngine, DialogueRequest, DialogueTurn } from './types';
import { pickMockResponders } from './mockEngine';
import { MATCH_THRESHOLD, rank, scorePattern, timeOfDay, type MatchContext } from './matcher';
import { extractUserName, hasNegation, looksLikeQuestion, normalize } from './normalize';
import { analyzeTraits, endsWithPrompt, splitClauses } from './traits';
import { reaskedSlot, withoutReask } from './reask';
import { fallbackKind, type FallbackKind } from './fallback';
import { buildContext, focusTerm, resolveEllipsis, TOPICS, type Ellipsis } from './context';
import { ACK_KINDS, answerFor, pickTemplate, savedKey, savedMemory, scheduleFollowup, visibleFor, type MemoryTemplates } from './memoryLayer';
import { CRISIS_HELP, isCrisisMessage } from './safety';
import { asksAboutTerm, knows, loreSay, searchLore } from '@/lorebook';

export type PatternContent = Readonly<Record<string, readonly DialoguePattern[]>>;

export interface OfflineEngineOptions {
  /** 캐릭터 id → 패턴 목록. 여기에 없는 캐릭터는 fallback 엔진(Mock)이 처리한다. */
  content: PatternContent;
  fallback: DialogueEngine;
  rng?: () => number;
  /** 캐릭터 id → 사용자가 부르는 이름(호칭 제거용). 예: 하이 에이메스 → 하이 */
  callNames?: Readonly<Record<string, readonly string[]>>;
  /** 캐릭터 id → 기억·문맥 응답 템플릿. 없는 캐릭터는 기억 응답을 만들지 않고 기존 방식대로 처리한다 */
  templates?: Readonly<Record<string, MemoryTemplates>>;
  /** Phase 4 이전 동작(문맥 해소·로어북·기억 템플릿 없음). 수정 전후 비교 평가용이며 앱은 쓰지 않는다. */
  legacy?: boolean;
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

const CLAIM = /(.{0,12}?)\s*['"“‘「](.{2,40}?)['"”’」]\s*(?:라고|이라고|고)\s*(?:했|말했|그랬|적었)/;
/** 따옴표 없이 "너 ~한다고 했잖아" */
/** "어제 네가 같이 여행 가자고 했잖아"처럼 2인칭 주어로 상대(캐릭터)가 한 말을 주장하는 문장 */
const CLAIM_YOU = /^(.{0,20}?(?:너|네가|니가|넌|너는))\s*(.{3,40}?)\s*(?:라고|이라고|다고|자고|냐고|으라고)\s*(?:했|말했|그랬)/;
const CLAIM_PLAIN = /^(.{0,12}?)\s*(?:아까|전에|예전에|분명히)?\s*(.{3,40}?)\s*(?:라고|이라고|다고|한다고|좋아한다고|싫어한다고)\s*(?:했|말했|그랬)/;
const SELF_REF = /(?:^|\s)(?:너|넌|네가|니가|너는|너도)(?:\s|$)/;
const compactText = (t: string) => normalize(t).replace(/\s+/g, '');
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
    const now0 = req.context?.now ?? Date.now();
    const tpl = opts.legacy ? undefined : opts.templates?.[speakerId];
    const memEvents = req.context?.memory?.events ?? [];
    const visible = req.context?.memory ? visibleFor(req.context.memory.memories, speakerId, req.conversation) : [];
    // 현재 입력을 뺀 이전 대화로 문맥을 만든다
    const last = req.history[req.history.length - 1];
    const prior = last && last.role === 'user' && last.text === req.userMessage.text ? req.history.slice(0, -1) : req.history;
    const cctx = buildContext(prior, now0);
    const memDebug: NonNullable<DialogueDebug['memory']> = { topic: cctx.topics[0] ? TOPICS[cctx.topics[0]].label : null, resolved: null, events: memEvents.map((e) => e.type), used: [], lore: null, notes: [] };
    const recentLines = mine.slice(-RECENT_WINDOW).map((m) => m.text);
    /** 기억·문맥 템플릿으로 응답을 확정한다(패턴 매칭을 거치지 않는 응답) */
    const templateTurn = (key: string, slots: Record<string, string | undefined>, why: string, usedIds: string[] = []): DialogueTurn | null => {
      if (!tpl) return null;
      const line = pickTemplate(tpl, key, slots, rng, [...recentLines, ...(req.context?.avoidTexts ?? [])]);
      if (!line) return null;
      memDebug.used = usedIds;
      memDebug.notes.push(why);
      const debug: DialogueDebug = {
        engine: 'offline-patterns', patternId: `memory.${key}`, intent: why, score: 1, threshold: MATCH_THRESHOLD, responseId: `memory.${key}`, emotion: line.emotion,
        matchFailed: false, reason: 'match', usedContext: true, focus: null, normalized, candidates: [], notes: [why], memory: memDebug,
      };
      opts.onDebug?.(debug, req, speakerId);
      return { speakerId, text: line.text, emotion: line.emotion, mock: false, patternId: `memory.${key}`, debug, usedMemoryIds: usedIds };
    };
    // 위기 표현은 캐릭터 패턴·기억과 무관하게 공통 정책(safety.ts)으로 먼저 처리한다
    if (tpl && isCrisisMessage(raw)) {
      const t = templateTurn('safety.crisis', { help: CRISIS_HELP }, '위기 표현 공통 정책(safety.ts)');
      if (t) return t;
    }
    // 기억 명령(조회·삭제·정정·기억 요청·확인)은 일반 패턴 매칭과 분리해 먼저 처리한다
    if (tpl) {
      const ans = answerFor(memEvents);
      if (ans) {
        const t = templateTurn(ans.key, ans.slots, ans.note, ans.used);
        if (t) return t;
      }
      // 생일이 "오늘"이 아닌데 생일 축하 패턴(오늘이 생일이라고 가정)으로 답하면 사용자가 알려 준 날짜와 어긋난다 → 저장 확인으로 답한다
      const sv0 = savedMemory(memEvents);
      if (sv0?.kind === 'birthday' && sv0.date?.month) {
        const d = new Date(now0);
        if (!(d.getMonth() + 1 === sv0.date.month && d.getDate() === sv0.date.day)) {
          const sk = savedKey(sv0);
          const t = templateTurn(sk.key, sk.slots, '생일 저장: 오늘이 생일이 아니어서 생일 축하 패턴 대신 저장 확인으로 응답');
          if (t) return t;
        }
      }
    }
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
    // 작별 인사는 문장 전체의 성격이다. 절 분리로 "오늘도 즐거웠어요"만 떼어 평가해도 작별로 본다(Phase 5-A).
    const wholeFarewell = analyzeTraits(raw, names).farewell;
    const evaluate = (input: string) => {
      const text = stripAddress(input, names);
      // 말의 대상(에이메스 자신인지)은 호칭을 떼기 전 입력으로 판단한다("에이메스 졸려?"는 에이메스에게 묻는 말)
      const traits = { ...analyzeTraits(text, names), aboutChar: analyzeTraits(input, names).aboutChar };
      if (wholeFarewell) traits.farewell = true;
      return rank(pool.map((p) => scorePattern(p, text, ctx, traits)));
    };

    let ranked = evaluate(raw);
    const notes: string[] = [];
    // "○○가 '…'라고 했잖아": 캐릭터가 한 적 없는 말을 했다고 주장하면 수긍하지 않는다(실제로 한 말이면 일반 흐름)
    if (tpl) {
      // 세 형태 중 "상대(캐릭터)가 한 말"로 읽히는 첫 번째를 쓴다(앞 정규식이 주어 없이 먼저 걸려 뒤 형태를 가리지 않도록)
      const aboutSpeaker = (m: RegExpExecArray | null) => !!m && (SELF_REF.test(m[1] ?? '') || /(너|네가|니가|넌)(\s|$)/.test(m[1] ?? '') || (opts.callNames?.[speakerId] ?? []).some((n) => (m[1] ?? '').includes(n)) || /^(너|네가|니가|넌)\s/.test(raw.trim()));
      const claim = [CLAIM.exec(raw), CLAIM_PLAIN.exec(raw), CLAIM_YOU.exec(raw)].find(aboutSpeaker) ?? null;
      if (claim) {
        const quoted = compactText(claim[2]!);
        const said = quoted.length >= 2 && mine.some((m) => compactText(m.text).includes(quoted));
        if (!said) {
          const t = templateTurn('claim.unsupported', {}, '캐릭터가 한 말이라는 사용자 주장을 지난 대화에서 찾을 수 없어 수긍하지 않음');
          if (t) return t;
        }
      }
    }
    // 생략·지시어 입력("너는?", "그것도 좋아해?")은 문맥으로 풀어 쓴 문장으로 다시 평가한다. 원문보다 낮거나 임계값 미만이면 쓰지 않는다.
    const ell: Ellipsis | null = opts.legacy ? null : resolveEllipsis(raw, cctx, prior, opts.callNames?.[speakerId] ?? []);
    if (ell?.kind === 'return' && tpl) {
      const fact = ell.subject;
      const t = templateTurn(fact ? 'ctx.return.fact' : 'ctx.return', { topic: ell.term ?? (ell.topic ? TOPICS[ell.topic].label : undefined), subject: fact ?? undefined }, '이전 주제로 복귀');
      if (t) return t;
    }
    if (ell?.resolved) {
      const alt = evaluate(ell.resolved);
      const a = alt[0]?.score ?? 0;
      const r0 = ranked[0]?.score ?? 0;
      // 기존 패턴(직전 응답 문맥 조건 등)이 이미 임계값 이상으로 맞았다면 그대로 둔다. 풀어쓴 문장은 원문이 맞지 않을 때만 쓴다.
      const top0 = ranked[0];
      // 직전 응답이 기억·로어북 템플릿이라 패턴 문맥이 없거나, 문맥 없이 맞은 일반 후속 패턴이면 사용자가 말한 주제로 풀어쓴 문장을 우선한다
      const prevSynthetic = !!prev?.patternId && /^(memory|lorebook)\./.test(prev.patternId);
      const genericFollowup = !!top0 && top0.pattern.category === 'followup' && !top0.usedContext;
      const preferResolved = ell.kind === 'you-too' && !!ell.subject && (prevSynthetic || genericFollowup);
      if ((r0 < MATCH_THRESHOLD || preferResolved) && a >= MATCH_THRESHOLD + 0.05) {
        ranked = alt;
        memDebug.resolved = ell.resolved;
        notes.push(`문맥 해소(${ell.kind}): 「${raw.trim()}」→「${ell.resolved}」`);
      } else {
        notes.push(`문맥 해소 시도(${ell.kind}) 「${ell.resolved}」 점수 ${a.toFixed(2)} — 채택하지 않음`);
        // 사용자가 말한 취향을 되묻는 "너는?"인데 알 수 있는 정보가 없으면 엉뚱한 일반 후속 답 대신 솔직하게 답한다
        if (preferResolved && tpl) {
          const t = templateTurn('ctx.you-unknown', { subject: ell.subject ?? undefined }, '"너는?" — 사용자가 말한 취향에 대한 캐릭터 정보가 없어 지어내지 않고 되물음');
          if (t) return t;
        }
      }
    }
    let focus: string | null = null;

    // 직전 사용자 발화와 이어 말한 입력: 현재 입력만으로는 맞지 않을 때 직전 발화와 합쳐 다시 평가한다(임계값은 그대로, 합쳐 평가한 쪽이 충분히 높을 때만)
    // (질문은 그 자체로 새 요청이라 직전 사용자 발화와 합치지 않는다: "진짜 그게 다예요?"가 앞 발화와 합쳐져 엉뚱한 응답이 나왔다)
    if (!opts.legacy && !ell?.resolved && (ranked[0]?.score ?? 0) < MATCH_THRESHOLD && cctx.lastUser && prior.length > 0 && raw.length <= 40 && !looksLikeQuestion(raw)) {
      const lastMsg = prior[prior.length - 1];
      const recentUser = lastMsg?.role === 'character' ? prior[prior.length - 2] : lastMsg;
      if (recentUser?.role === 'user' && recentUser.text !== raw) {
        const comb = evaluate(`${recentUser.text} ${raw}`);
        const cb = comb[0];
        if (cb && cb.score >= MATCH_THRESHOLD + 0.1 && cb.pattern.id !== prev?.patternId) {
          ranked = comb;
          memDebug.resolved = `${recentUser.text} ${raw}`;
          notes.push(`직전 발화와 합쳐 평가: 「${recentUser.text}」+「${raw.trim()}」 → ${cb.pattern.id} (${cb.score.toFixed(2)})`);
        }
      }
    }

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
      const useClause = (requests.length > 0 && !wholeBeatsRequest) || (!keepWhole && (semantic.length > 0 ? !wholeSemantic || (pickTop?.semHits ?? 0) > (ranked[0]?.semHits ?? 0) : (pickTop?.score ?? 0) > wholeScore + (wholeScore >= MATCH_THRESHOLD ? 0.1 : 0)));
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
      // 패턴이 맞지 않을 때의 기억·문맥 응답: ① 방금 저장한 기억 확인 ② 로어북 ③ 생략·지시어 되묻기
      const dup = memEvents.find((e) => e.type === 'duplicate');
      if (dup && 'memory' in dup && tpl) {
        const t = templateTurn('saved.duplicate', { subject: dup.memory.subject, value: dup.memory.value }, '이미 저장된 기억과 같은 말');
        if (t) return t;
      }
      const sv = savedMemory(memEvents);
      if (sv && tpl) {
        const sk = savedKey(sv);
        const t = templateTurn(sk.key, sk.slots, '새 기억 저장 확인(패턴 매칭 실패)');
        if (t) return t;
      }
      if (!opts.legacy && asksAboutTerm(raw)) {
        const hit = searchLore(raw)[0];
        if (hit) {
          if (knows(hit.entry, speakerId)) {
            const say = loreSay(hit.entry, speakerId, rng, recentLines);
            if (say) {
              memDebug.lore = hit.entry.id;
              memDebug.notes.push(`로어북 「${hit.entry.name}」(${hit.entry.provenance}, 신뢰도 ${hit.entry.reliability}, 초안)`);
              const debug: DialogueDebug = {
                engine: 'offline-patterns', patternId: `lorebook.${hit.entry.id}`, intent: `로어북: ${hit.entry.name}`, score: 1, threshold: MATCH_THRESHOLD, responseId: `lorebook.${hit.entry.id}`,
                emotion: say.emotion, matchFailed: false, reason: 'match', usedContext: false, focus: hit.term, normalized, candidates: ranked.slice(0, 3).map((x) => ({ patternId: x.pattern.id, score: Number(x.score.toFixed(3)) })), notes: [...notes], memory: memDebug,
              };
              opts.onDebug?.(debug, req, speakerId);
              return { speakerId, text: say.text, emotion: say.emotion, mock: false, patternId: `lorebook.${hit.entry.id}`, debug };
            }
          }
          const t = templateTurn('lore.unknown', { term: hit.term }, `로어북에 있지만 이 캐릭터는 모르는 항목: ${hit.entry.id}`);
          if (t) return t;
        }
      }
      if (ell && tpl) {
        const topicLabel = ell.topic ? TOPICS[ell.topic].label : ell.kind === 'another' || ell.kind === 'why' ? (focusTerm(cctx.lastUser ?? '', names) ?? undefined) : undefined;
        const key =
          ell.kind === 'you-too' ? (ell.subject ? 'ctx.you-unknown' : topicLabel ? 'ctx.you-unknown.topic' : 'ctx.ambiguous')
          : ell.kind === 'that' ? (ell.subject ? 'ctx.that' : 'ctx.ambiguous')
          : ell.kind === 'why' ? (topicLabel ? 'ctx.why' : 'ctx.ambiguous')
          : ell.kind === 'another' ? (topicLabel ? 'ctx.another' : 'ctx.ambiguous')
          : null;
        if (key) {
          const t = templateTurn(key, { subject: ell.subject ?? undefined, topic: topicLabel }, `생략·지시어(${ell.kind}) — 맞는 패턴이 없어 문맥을 짚어 되물음`);
          if (t) return t;
        }
      }
      // 직전 사용자 발화가 있는 짧은 이어 말하기: 직전 이야기의 중심 단어를 짚어 구체적으로 되묻는다(상담원식 일반 폴백 대신)
      const lastUserText = cctx.lastUser;
      if (tpl && !ell && lastUserText && raw.length <= 40 && prev?.patternId !== 'memory.ctx.continue') {
        const term = focusTerm(lastUserText, names);
        // 직전 이야기와 무관한 새 질문(의문사가 있고 지시어도, 직전 중심 단어도 없음)은 이어 말하기로 보지 않는다
        const anaphoric = /(^|\s)(그|그거|그것|그건|그게|그럼|그러면|그래서|거기|걔|아까|방금|이거|이건|저거)(\s|$|[은는이가도를을])/.test(raw);
        const newTopicQuestion = looksLikeQuestion(raw) && !anaphoric && !(term && raw.includes(term));
        // 짧은 이어 말하기·지시어 입력에만 쓴다(새 이야기를 억지로 직전 주제에 잇지 않는다)
        // Phase 5-A: 직전 이야기를 가리키는 지시어가 있는 서술("그럼 그거 해볼래요")에만 쓴다. 질문·요청은 그 자체로 새 요청이라 "어떤 점이 궁금한지"를 되묻지 않고,
        // 지시어 없는 짧은 입력("그냥", "별로")은 주제를 억지로 잇지 않는다(일반 폴백).
        const shortFollow = anaphoric && !looksLikeQuestion(raw) && !analyzeTraits(raw, names).request;
        if (term && !newTopicQuestion && shortFollow) {
          const t = templateTurn('ctx.continue', { term }, `직전 이야기(「${lastUserText}」)의 중심 단어「${term}」를 짚어 이어 가기를 되물음`);
          if (t) return t;
        }
      }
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
      fbKind = fallbackKind(normalized, analyzeTraits(stripAddress(raw, names), names), !!ctx.prev, looksLikeQuestion(raw));
      fbKind = analyzeTraits(raw, names).aboutChar && looksLikeQuestion(raw) && fbKind === 'plain' ? 'char' : fbKind;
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
    // 패턴이 맞은 응답 뒤에 기억을 활용한 짧은 문장을 덧붙인다(저장 확인·일정 후속)
    let text = picked.text;
    const usedIds: string[] = [];
    if (reason === 'match' && tpl && !rephrase) {
      const sv = savedMemory(memEvents);
      if (sv && ACK_KINDS.has(sv.kind)) {
        const ack = pickTemplate(tpl, `ack.${sv.kind}`, {}, rng);
        if (ack) {
          text = `${text} ${ack.text}`;
          memDebug.notes.push(`저장 확인 덧붙임(${sv.kind})`);
        }
      }
      if (chosen.category === 'greeting' && !chosen.conditions.includes('first_conversation')) {
        const fu = scheduleFollowup(visible, now0);
        const line = fu ? pickTemplate(tpl, fu.key, fu.slots, rng, recentLines) : null;
        if (fu && line) {
          text = `${text} ${line.text}`;
          usedIds.push(...fu.used);
          memDebug.notes.push(fu.note);
        }
      }
    }
    memDebug.used = usedIds;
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
      memory: memDebug,
    };
    opts.onDebug?.(debug, req, speakerId);
    return { speakerId, text, emotion, mock: false, patternId: chosen.id, debug, usedMemoryIds: usedIds };
  };

  return {
    respond(req: DialogueRequest): DialogueTurn[] {
      let speakers = pickMockResponders(req.conversation.participantIds, req.userMessage.targetId, req.conversation.kind);
      // 기억 명령(조회·삭제·정정 등)은 한 캐릭터만 답한다(단체방에서 확인 응답이 여러 번 나오지 않도록)
      if (speakers.length > 1 && answerFor(req.context?.memory?.events ?? [])) {
        const first = speakers.find((id) => opts.templates?.[id]) ?? speakers[0]!;
        speakers = [first];
      }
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
