import { createOfflineEngine } from './offlineEngine';
import { mockEngine } from './mockEngine';
import { CALL_NAMES, MEMORY_TEMPLATES, PATTERN_CONTENT } from './content';

export type { DialogueEngine, DialogueRequest, DialogueTurn } from './types';
export { mockEngine, typingDelay, pickMockResponders, MAX_GROUP_REPLIES } from './mockEngine';
export { createOfflineEngine } from './offlineEngine';
export { CALL_NAMES, hasDialogueContent, MEMORY_TEMPLATES, PATTERN_CONTENT } from './content';
export { MATCH_THRESHOLD } from './matcher';

declare const __DEV__: boolean | undefined;

/** 앱 기본 엔진: 패턴이 있는 캐릭터(현재 에이메스)는 오프라인 패턴 엔진, 나머지는 Mock. */
export const appEngine = createOfflineEngine({
  content: PATTERN_CONTENT,
  fallback: mockEngine,
  callNames: CALL_NAMES,
  templates: MEMORY_TEMPLATES,
  onDebug: (d, req, speakerId) => {
    if (typeof __DEV__ !== 'undefined' && __DEV__)
      console.debug('[dialogue]', speakerId, JSON.stringify(req.userMessage.text), d.reason, d.patternId, d.score, d.responseId);
  },
});
