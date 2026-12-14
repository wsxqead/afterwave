import type { Character } from '@/types';
import type { Scheme } from './colors';
import { resolveCharacterTheme, type ResolvedCharacterTheme } from './characterThemes';

export type { ResolvedCharacterTheme };

/** 캐릭터 + 현재 모드(light/dark)로 계산된 테마. 화면에서는 useCharacterTheme(ch)를 쓴다. */
export const characterTheme = (ch: Character | undefined, scheme: Scheme): ResolvedCharacterTheme => resolveCharacterTheme(ch, scheme);
