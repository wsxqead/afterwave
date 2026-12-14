import type { ChatMessage, ConversationKind, DialogueDebug, Emotion } from '@/types';

export type { DialogueDebug };

/** 엔진이 응답 생성에 필요로 하는 입력 (UI·저장소와 독립) */
export interface DialogueRequest {
  conversation: { id: string; kind: ConversationKind; participantIds: string[] };
  userMessage: { text: string; /** 단체방에서 지목한 캐릭터 */ targetId: string | null };
  /** 사용자 메시지를 포함한 최근 대화 기록 */
  history: readonly ChatMessage[];
  context?: {
    /** 사용자가 설정한 이름(없으면 null). 템플릿 {userName} 처리에 사용 */
    userName?: string | null;
    /** 현재 시각(ms). 시간대 조건·테스트용 */
    now?: number;
    /** 이번에 다시 쓰지 말아야 할 응답 문장 (응답 재생성 시 직전 응답) */
    avoidTexts?: readonly string[];
  };
}

/** 엔진이 돌려주는 발언 1건 (발언 순서대로) */
export interface DialogueTurn {
  speakerId: string;
  text: string;
  emotion: Emotion;
  mock: boolean;
  patternId?: string;
  debug?: DialogueDebug;
}

export interface DialogueEngine {
  respond(request: DialogueRequest): DialogueTurn[];
}
