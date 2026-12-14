import type { DialoguePattern } from '@/types/characterData';
import aemeathDraft from '../../../characters/aemeath/dialogues/draft-30.json';
import type { PatternContent } from './offlineEngine';

/**
 * 캐릭터별 대화 패턴. 현재 에이메스의 **초안(draft) 30개**를 개발 검증 목적으로 연결한다.
 * 연결은 검수 완료가 아니다 — 각 패턴의 review 값은 JSON 그대로(draft) 유지된다.
 */
export const PATTERN_CONTENT: PatternContent = {
  aemeath: aemeathDraft.patterns as unknown as DialoguePattern[],
};

export const hasDialogueContent = (characterId: string): boolean => (PATTERN_CONTENT[characterId]?.length ?? 0) > 0;
