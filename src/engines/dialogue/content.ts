import type { DialoguePattern } from '@/types/characterData';
import aemeathDraft from '../../../characters/aemeath/dialogues/draft-500.json';
import type { PatternContent } from './offlineEngine';

/**
 * 캐릭터별 대화 패턴. 현재 에이메스의 **초안(draft) 500개**를 개발 검증 목적으로 연결한다.
 * 연결은 검수 완료가 아니다 — 각 패턴의 review 값은 JSON 그대로(draft) 유지된다.
 */
export const PATTERN_CONTENT: PatternContent = {
  aemeath: aemeathDraft.patterns as unknown as DialoguePattern[],
};

/** 사용자가 캐릭터를 부를 때 쓰는 이름. 호칭만 있는 부분은 매칭에서 제외한다. */
export const CALL_NAMES: Readonly<Record<string, readonly string[]>> = { aemeath: ['에이메스'] };

export const hasDialogueContent = (characterId: string): boolean => (PATTERN_CONTENT[characterId]?.length ?? 0) > 0;
