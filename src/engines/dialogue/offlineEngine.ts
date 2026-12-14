import type { ChatMessage, DialogueDebug, Emotion } from '@/types';
import type { DialoguePattern } from '@/types/characterData';
import type { DialogueEngine, DialogueRequest, DialogueTurn } from './types';
import { pickMockResponders } from './mockEngine';
import { MATCH_THRESHOLD, rank, scorePattern, timeOfDay, type MatchContext } from './matcher';
import { extractUserName, hasNegation, looksLikeQuestion, normalize } from './normalize';

export type PatternContent = Readonly<Record<string, readonly DialoguePattern[]>>;

export interface OfflineEngineOptions {
  /** 캐릭터 id → 패턴 목록. 여기에 없는 캐릭터는 fallback 엔진(Mock)이 처리한다. */
  content: PatternContent;
  fallback: DialogueEngine;
  rng?: () => number;
  onDebug?: (debug: DialogueDebug, request: DialogueRequest, speakerId: string) => void;
}

const RECENT_WINDOW = 10; // 중복 방지에 보는 최근 캐릭터 응답 수
const NAME_WINDOW = 3; // 이 안에 사용자 이름을 이미 불렀으면 이름 들어간 변형을 피한다
const FOLLOWUP_AFTER = ['comfort', 'emotion'];

const fillTemplate = (text: string, name: string | null) => text.replace(/\{userName\}/g, name ?? '');

function pickResponse(
  pattern: DialoguePattern,
  recent: string[],
  recentForName: string[],
  userName: string | null,
  inputName: string | null,
  avoid: readonly string[],
  rng: () => number,
): { index: number; text: string } {
  const name = inputName ?? userName;
  const nameRecent = !inputName && !!userName && recentForName.some((t) => t.includes(`${userName}님`));
  const opts = pattern.responses.map((r, index) => {
    const uses = r.text.includes('{userName}');
    return { index, uses, text: fillTemplate(r.text, name) };
  });
  const allowed = opts.filter((o) => !o.uses || (!!name && !nameRecent));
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
    const ranked = rank(pool.map((p) => scorePattern(p, raw, ctx)));
    const best = ranked[0];
    const notes: string[] = [];

    let chosen: DialoguePattern | undefined;
    const score = best?.score ?? 0;
    let reason: DialogueDebug['reason'] = 'match';
    let nameIntro: string | null = null;

    if (best && best.score >= MATCH_THRESHOLD) {
      chosen = best.pattern;
      nameIntro = best.nameIntro;
      notes.push(...best.notes);
    } else {
      const negated = ranked.some((s) => s.negated) || (hasNegation(normalized) && !best);
      const prevPattern = prev?.patternId ? patterns.find((p) => p.id === prev.patternId) : undefined;
      const followup = usable.find(
        (p) => p.category === 'followup' && ctx.hasPrevTurn && (ctx.kind === 'direct' ? p.scope.direct : p.scope.group),
      );
      if (
        !negated &&
        !looksLikeQuestion(raw) &&
        /[가-힣]{4,}/.test(raw) &&
        prevPattern &&
        FOLLOWUP_AFTER.includes(prevPattern.category) &&
        followup
      ) {
        chosen = followup;
        reason = 'context-followup';
        notes.push(`직전 패턴(${prevPattern.id})이 ${prevPattern.category}라 이어 듣는 응답 사용`);
      } else {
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
      }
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
    const picked = pickResponse(
      chosen,
      recentTexts,
      mine.slice(-NAME_WINDOW).map((m) => m.text),
      userName,
      inputName,
      req.context?.avoidTexts ?? [],
      rng,
    );
    const emotion: Emotion = chosen.responses[picked.index]!.emotion;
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
