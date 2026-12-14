import type { DialoguePattern } from '@/types/characterData';
import aemeathDraft from '../../../characters/aemeath/dialogues/draft-500.json';
import aemeathMemory from '../../../characters/aemeath/dialogues/memory-templates.json';
import type { PatternContent } from './offlineEngine';
import type { MemoryTemplates } from './memoryLayer';

/**
 * 캐릭터별 대화 패턴. 현재 에이메스의 **초안(draft) 500개**를 개발 검증 목적으로 연결한다.
 * 연결은 검수 완료가 아니다 — 각 패턴의 review 값은 JSON 그대로(draft) 유지된다.
 */
export const PATTERN_CONTENT: PatternContent = {
  aemeath: aemeathDraft.patterns as unknown as DialoguePattern[],
};

/** 캐릭터별 기억·문맥 응답 템플릿(패턴 500개와 별개의 캐릭터 데이터). 여기 없는 캐릭터는 기억 응답을 만들지 않는다. */
export const MEMORY_TEMPLATES: Readonly<Record<string, MemoryTemplates>> = {
  aemeath: aemeathMemory.templates as unknown as MemoryTemplates,
};

/** 사용자가 캐릭터를 부를 때 쓰는 이름. 호칭만 있는 부분은 매칭에서 제외한다. */
export const CALL_NAMES: Readonly<Record<string, readonly string[]>> = { aemeath: ['에이메스'] };

export const hasDialogueContent = (characterId: string): boolean => (PATTERN_CONTENT[characterId]?.length ?? 0) > 0;
