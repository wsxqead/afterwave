import { ACTIVE_CHARACTERS } from '@/features/characters';

/** 단체방 최소 인원 */
export const GROUP_MIN_PARTICIPANTS = 2;
/** 공통 정책상 최대 인원 (v1.0 기준). 실제 상한은 활성 캐릭터 수에 의해 제한된다. */
export const GROUP_POLICY_MAX_PARTICIPANTS = 10;

/** Cycle 1: 활성 5명 → 5, Cycle 2: 활성 10명 → 10. 화면별 하드코딩 금지. */
export const groupMaxParticipants = (activeCount: number = ACTIVE_CHARACTERS.length): number =>
  Math.min(GROUP_POLICY_MAX_PARTICIPANTS, activeCount);

export const isValidGroupSize = (n: number): boolean => n >= GROUP_MIN_PARTICIPANTS && n <= groupMaxParticipants();
