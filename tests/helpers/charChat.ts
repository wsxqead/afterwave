import { createOfflineEngine, mockEngine } from '@/engines/dialogue';
import type { PatternContent } from '@/engines/dialogue/offlineEngine';
import type { MemoryTemplates } from '@/engines/dialogue/memoryLayer';
import type { ChatMessage } from '@/types';
import type { DialoguePattern } from '@/types/characterData';
import { seeded } from './chat';

/** 임의 캐릭터의 패턴 목록으로 엔진을 만들어 대화를 이어가는 헬퍼(캐릭터 등록 전 작성 중인 패턴 시험용). */
export function charChat(characterId: string, patterns: readonly DialoguePattern[], opts: { callNames?: string[]; templates?: MemoryTemplates; kind?: 'direct' | 'group'; participants?: string[]; targetId?: string | null; seed?: number; userName?: string | null; hour?: number } = {}) {
  const content: PatternContent = { [characterId]: patterns };
  const engine = createOfflineEngine({
    content,
    fallback: mockEngine,
    rng: seeded(opts.seed),
    callNames: { [characterId]: opts.callNames ?? [] },
    templates: opts.templates ? { [characterId]: opts.templates } : undefined,
  });
  const history: ChatMessage[] = [];
  let n = 0;
  const ask = (text: string, avoid: string[] = []) => {
    history.push({ id: `u${n++}`, conversationId: 'c', role: 'user', text, createdAt: n, mock: false });
    const turns = engine.respond({
      conversation: { id: 'c', kind: opts.kind ?? 'direct', participantIds: opts.participants ?? [characterId] },
      userMessage: { text, targetId: opts.targetId ?? null },
      history,
      context: { userName: opts.userName ?? null, now: new Date(2026, 0, 1, opts.hour ?? 9).getTime(), avoidTexts: avoid },
    });
    for (const t of turns) history.push({ id: `a${n++}`, conversationId: 'c', role: 'character', characterId: t.speakerId, text: t.text, emotion: t.emotion, patternId: t.patternId, debug: t.debug, createdAt: n, mock: t.mock });
    return turns;
  };
  /** 직전 캐릭터 응답이 있는 상태로 시작(후속·문맥 조건 시험용) */
  const seedPrev = (text: string, patternId: string) => {
    history.push({ id: 'seed-a', conversationId: 'c', role: 'character', characterId, text, emotion: 'neutral', patternId, createdAt: 0, mock: false });
  };
  return { ask, history, seedPrev };
}
