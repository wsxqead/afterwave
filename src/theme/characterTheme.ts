import type { Character, CharacterTheme } from '@/types';
import { colors, elementColors } from './tokens';

export type { CharacterTheme };

/** 캐릭터별 독립 테마 덮어쓰기 지점. 현재는 비어 있고 속성 색상 기본값을 사용한다. */
const overrides: Record<string, Partial<CharacterTheme>> = {};

export function characterTheme(ch: Character): CharacterTheme {
  const base = elementColors[ch.element];
  return {
    accent: base.accent,
    secondary: colors.lavender,
    background: base.deep,
    bubble: colors.surfaceStrong,
    imageRef: null,
    emotionImages: {},
    ...overrides[ch.id],
  };
}
