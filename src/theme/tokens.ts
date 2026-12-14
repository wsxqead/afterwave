/**
 * 색상이 아닌 공통 디자인 토큰(여백·반경·글자·크기). 색상은 palette(라이트/다크)와 캐릭터 테마가 맡는다.
 * 화면 코드에서 숫자를 반복해 쓰지 않고 여기 값을 쓴다.
 */
import { Platform } from 'react-native';
/** 한글을 음절 중간이 아니라 단어 단위로 줄바꿈(웹). 네이티브는 기본 동작이 이미 단어 단위다. */
export const koWrap = (Platform.OS === 'web' ? { wordBreak: 'keep-all' } : {}) as object;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;
/** 최소 터치 영역 */
export const touch = 44;
export const hairline = 1;
export const fontSize = { caption: 11, small: 13, body: 15, lead: 16, h2: 17, title: 22, display: 28 } as const;
export const fontWeight = { regular: '400', medium: '500', semibold: '600' } as const;
export const iconSize = { sm: 16, md: 20, lg: 24 } as const;
/** 애니메이션 기본값(ms). 과도한 애니메이션 지양 */
export const motion = { fast: 150, normal: 220, slow: 400 } as const;
/** 웹(PC 브라우저)에서 모바일 레이아웃을 가운데 표시하는 최대 폭 */
export const WEB_MAX_WIDTH = 520;

import type { Element } from '@/types';
/** 게임 속성 표기(상세의 출처·정보 영역에서만 사용). UI 색상과는 무관하다. */
export const elementLabel: Record<Element, string> = {
  aero: '기류',
  electro: '전도',
  fusion: '용융',
  havoc: '인멸',
  spectro: '회절',
  glacio: '응결',
};
