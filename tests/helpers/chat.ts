import { CALL_NAMES, PATTERN_CONTENT, createOfflineEngine, mockEngine } from '@/engines/dialogue';
import type { ChatMessage } from '@/types';

export const seeded = (seed = 7) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

/** 한 대화를 이어가며 엔진에 묻는 헬퍼 (스토어 없이 history를 직접 쌓는다). */
export function chat(
  kind: 'direct' | 'group' = 'direct',
  opts: { userName?: string | null; participants?: string[]; targetId?: string | null; hour?: number; seed?: number } = {},
) {
  const engine = createOfflineEngine({ content: PATTERN_CONTENT, fallback: mockEngine, rng: seeded(opts.seed), callNames: CALL_NAMES });
  const history: ChatMessage[] = [];
  let n = 0;
  const ask = (text: string, avoid: string[] = []) => {
    history.push({ id: `u${n++}`, conversationId: 'c', role: 'user', text, createdAt: n, mock: false });
    const turns = engine.respond({
      conversation: { id: 'c', kind, participantIds: opts.participants ?? ['aemeath'] },
      userMessage: { text, targetId: opts.targetId ?? null },
      history,
      context: {
        userName: opts.userName === undefined ? null : opts.userName,
        now: new Date(2026, 0, 1, opts.hour ?? 9).getTime(),
        avoidTexts: avoid,
      },
    });
    for (const t of turns)
      history.push({
        id: `a${n++}`,
        conversationId: 'c',
        role: 'character',
        characterId: t.speakerId,
        text: t.text,
        emotion: t.emotion,
        patternId: t.patternId,
        debug: t.debug,
        createdAt: n,
        mock: t.mock,
      });
    return turns;
  };
  return { ask, history };
}

/** 직전 에이메스 응답이 이미 있는 상태에서 시작하는 대화 (후속 대화·문맥 조건 시험용). */
export function chatAfter(prevText: string, prevPatternId: string | undefined, opts: Parameters<typeof chat>[1] = {}) {
  const c = chat('direct', opts);
  c.history.push({
    id: 'seed-a',
    conversationId: 'c',
    role: 'character',
    characterId: 'aemeath',
    text: prevText,
    emotion: 'neutral',
    patternId: prevPatternId,
    createdAt: 0,
    mock: false,
  });
  return c;
}
