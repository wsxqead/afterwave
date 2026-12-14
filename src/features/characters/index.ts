import type { Character } from '@/types';
import { ALL_CHARACTERS } from './data';

export { ALL_CHARACTERS };

/** 앱의 어느 화면에서도 노출·이용할 수 있는 캐릭터 (availability === 'active') */
export const ACTIVE_CHARACTERS: readonly Character[] = ALL_CHARACTERS.filter((ch) => ch.availability === 'active');

/** 등록 데이터 조회. 비활성(planned)도 반환하므로 UI/생성 로직에서는 getActiveCharacter를 사용한다. */
export const getCharacter = (id: string): Character | undefined => ALL_CHARACTERS.find((ch) => ch.id === id);

export const getActiveCharacter = (id: string): Character | undefined => ACTIVE_CHARACTERS.find((ch) => ch.id === id);

export const isActiveCharacter = (id: string): boolean => getActiveCharacter(id) !== undefined;

/** 영문명 표시. 미확정이면 그 사실을 함께 표시한다. */
export const displayNameEn = (ch: Character): string => (ch.verification === 'unconfirmed' ? `${ch.nameEn} (미확정)` : ch.nameEn);
