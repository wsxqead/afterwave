import type { Element } from '@/types';

export const colors = {
  bg: '#0B0D22',
  bgDeep: '#070817',
  surface: 'rgba(255,255,255,0.06)',
  surfaceStrong: 'rgba(255,255,255,0.10)',
  border: 'rgba(200,205,255,0.14)',
  text: '#EEF0FF',
  textDim: '#A7ABCB',
  textFaint: '#6E7399',
  lavender: '#B9A8FF',
  blue: '#7FB2FF',
  danger: '#FF8A9B',
  warn: '#FFD27A',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;
export const touch = 48; // 최소 터치 영역
export const borderWidth = { hairline: 1, strong: 2 } as const;
export const fontSize = { caption: 11, small: 13, body: 15, h2: 18, title: 26, display: 32 } as const;
export const iconSize = { sm: 14, md: 20, lg: 26 } as const;
/** 애니메이션 기본값(ms). 과도한 애니메이션 지양 */
export const motion = { fast: 150, normal: 220, slow: 400 } as const;

export const type = {
  title: { fontSize: 26, fontWeight: '700', color: colors.text, letterSpacing: -0.3 },
  h2: { fontSize: 18, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, lineHeight: 23, color: colors.text },
  dim: { fontSize: 13, lineHeight: 19, color: colors.textDim },
  caption: { fontSize: 11, color: colors.textFaint, letterSpacing: 0.3 },
} as const;

/** 캐릭터별 테마의 기본값: 속성 색상. 개별 캐릭터 테마는 characterTheme()에서 덮어쓸 수 있다. */
export const elementColors: Record<Element, { accent: string; deep: string }> = {
  aero: { accent: '#6FE3C8', deep: '#123A4A' },
  electro: { accent: '#BB86FF', deep: '#2A1A55' },
  fusion: { accent: '#FF8A78', deep: '#4A1E32' },
  havoc: { accent: '#EE62A8', deep: '#3F1440' },
  spectro: { accent: '#F3DC8A', deep: '#3A3150' },
  glacio: { accent: '#86D8FF', deep: '#143455' },
};

// 위 속성 색상은 임시 팔레트이며 최종 디자인이 아니다 (Phase 6에서 실기기 확인 후 조정).

export const elementLabel: Record<Element, string> = {
  aero: '기류',
  electro: '전도',
  fusion: '용융',
  havoc: '인멸',
  spectro: '회절',
  glacio: '응결',
};
