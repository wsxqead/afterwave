import type { ConversationKind } from '@/types';
import type { Memory } from './types';

/**
 * 어떤 캐릭터가 어떤 대화방에서 쓸 수 있는 기억인가.
 * - user 범위: 항상
 * - character 범위: **개인 대화**에서 그 캐릭터만. 단체방에서는 개인 기억을 꺼내지 않는다
 * - conversation 범위: 그 대화방에서만
 * 지난 취향(past)·정정 전 값은 응답에 쓰지 않는다.
 */
export function visibleMemories(all: readonly Memory[], viewer: { speakerId: string; conversationId: string; kind: ConversationKind }): Memory[] {
  return all.filter((m) => {
    if (m.past) return false;
    if (m.scope === 'user') return true;
    if (m.scope === 'character') return viewer.kind === 'direct' && m.characterId === viewer.speakerId;
    return m.conversationId === viewer.conversationId;
  });
}

/** 새로 추출한 정보를 어느 범위에 저장하는가 */
export function scopeForNew(kindOfMemory: Memory['kind'], conv: { id: string; kind: ConversationKind; participantIds: readonly string[] }): Pick<Memory, 'scope' | 'characterId' | 'conversationId'> {
  if (kindOfMemory === 'name' || kindOfMemory === 'nickname') return { scope: 'user' };
  if (conv.kind === 'direct') return { scope: 'character', characterId: conv.participantIds[0] };
  return { scope: 'conversation', conversationId: conv.id };
}
