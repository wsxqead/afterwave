import type { ChatMessage, ConversationKind, Emotion } from '@/types';

/** 엔진이 응답 생성에 필요로 하는 입력 (UI·저장소와 독립) */
export interface DialogueRequest {
  conversation: { id: string; kind: ConversationKind; participantIds: string[] };
  userMessage: { text: string; /** 단체방에서 지목한 캐릭터 */ targetId: string | null };
  /** 사용자 메시지를 포함한 최근 대화 기록 */
  history: readonly ChatMessage[];
}

/** 엔진이 돌려주는 발언 1건 (발언 순서대로) */
export interface DialogueTurn {
  speakerId: string;
  text: string;
  emotion: Emotion;
  mock: boolean;
}

export interface DialogueEngine {
  respond(request: DialogueRequest): DialogueTurn[];
}
