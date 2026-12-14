import type { ThemeMode } from '@/stores/settings';

export const THEME_MODES: readonly (readonly [ThemeMode, string])[] = [
  ['system', '시스템 설정 따르기'],
  ['light', '라이트'],
  ['dark', '다크'],
];
export const THEME_MODE_LABEL: Record<ThemeMode, string> = { system: '시스템 설정 따르기', light: '라이트', dark: '다크' };
