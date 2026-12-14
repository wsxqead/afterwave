import type { Memory } from './types';

/**
 * 대화방이 삭제될 때 기억 처리(드라이버·메모리 미러가 같은 규칙을 쓴다).
 * - 그 대화방 범위(conversation)의 기억: 삭제
 * - 그 밖의 기억(사용자 공통·캐릭터별): 유지하되 원본 메시지·대화방 참조를 지우고 sourceDeleted 표시(끊어진 참조 방지)
 * ids === 'all' 이면 모든 대화방(모든 대화 기록 삭제).
 */
export function afterConversationsDeleted(list: readonly Memory[], ids: readonly string[] | 'all'): Memory[] {
  const hit = (cid: string | undefined) => !!cid && (ids === 'all' || ids.includes(cid));
  const out: Memory[] = [];
  for (const m of list) {
    if (m.scope === 'conversation' && (ids === 'all' || hit(m.conversationId))) continue;
    if (hit(m.sourceConversationId) || (ids === 'all' && m.sourceMessageId)) {
      out.push({ ...m, sourceMessageId: undefined, sourceConversationId: undefined, sourceDeleted: true });
    } else out.push(m);
  }
  return out;
}
