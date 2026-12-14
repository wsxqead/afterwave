import { getCharacter } from '@/features/characters';
import type { DialogueEngine, DialogueRequest, DialogueTurn } from './types';

/**
 * Phase 0 Mock 엔진. 패턴 매칭 없음, 외부 호출 없음.
 * 원작 캐릭터의 말투/성격을 재현하지 않으며 UI 동작 확인용 중립 문구만 사용한다.
 * Phase 4에서 오프라인 대화 엔진(DialogueEngine 구현체)으로 교체한다.
 */
const TEMPLATES = [
  (t: string) => `"${t}" 라고 보내셨네요. (UI 확인용 임시 응답)`,
  () => '지금은 화면 동작만 확인하는 임시 응답입니다.',
  (t: string) => `메시지를 받았어요: ${t.length > 24 ? t.slice(0, 24) + '…' : t}`,
  () => '이 문장은 캐릭터의 말투가 아니라 Mock 응답입니다.',
];

export const MAX_GROUP_REPLIES = 3;

/** 지목이 없으면 참여자 중 앞의 몇 명이 순서대로 응답한다 (발언자 결정 엔진이 아님). */
export function pickMockResponders(participantIds: string[], targetId: string | null, kind: 'direct' | 'group'): string[] {
  if (kind === 'direct') return participantIds.slice(0, 1);
  if (targetId && participantIds.includes(targetId)) return [targetId];
  return participantIds.slice(0, MAX_GROUP_REPLIES);
}

export const mockEngine: DialogueEngine = {
  respond({ conversation, userMessage, history }: DialogueRequest): DialogueTurn[] {
    const speakers = pickMockResponders(conversation.participantIds, userMessage.targetId, conversation.kind);
    return speakers.flatMap((speakerId, i) => {
      const ch = getCharacter(speakerId);
      if (!ch) return [];
      const body = TEMPLATES[(history.length + i) % TEMPLATES.length]!(userMessage.text.trim());
      return [{ speakerId, text: `[Mock · ${ch.nameKo}] ${body}`, emotion: 'neutral' as const, mock: true }];
    });
  },
};

/** 입력 중 표시를 확인할 수 있는 정도의 연출용 지연(ms). 엔진 로직이 아닌 UI 연출. */
export function typingDelay(userText: string): number {
  return 900 + Math.min(userText.length, 40) * 15;
}
