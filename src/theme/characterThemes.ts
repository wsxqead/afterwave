import type { Character } from '@/types';
import { alpha, ensureContrast, mix, onColor, paletteFor, type Scheme } from './colors';

/**
 * 캐릭터별 테마 데이터. 게임 속성과 무관한 UI 색상이다.
 * 새 캐릭터(Cycle 2)는 여기에 한 줄만 추가하면 같은 디자인 시스템을 그대로 쓴다. 없으면 앱 공통 포인트색으로 대체된다.
 */
export interface CharacterThemeData {
  /** 주요 색상(버튼·선택 표시·내가 보낸 말풍선 등의 채움색) */
  main: string;
  /** 보조 색상(작은 장식·구분용) */
  secondary: string;
  /** 라이트 모드에서 캐릭터 영역(대표 이미지 뒤 등)에 쓰는 배경 */
  lightBg: string;
  /** 다크 모드에서 캐릭터 영역에 쓰는 배경 */
  darkBg: string;
}

export const CHARACTER_THEME_DATA: Record<string, CharacterThemeData> = {
  aemeath: { main: '#E8A0BD', secondary: '#BCE9F3', lightBg: '#F7E8EF', darkBg: '#302630' },
  cartethyia: { main: '#C8B18B', secondary: '#7799CF', lightBg: '#F1EFE8', darkBg: '#283346' },
  hsin: { main: '#BE4654', secondary: '#D4BA8C', lightBg: '#F5E8E5', darkBg: '#39272C' },
  lily: { main: '#AA91D0', secondary: '#E3BCD9', lightBg: '#F1EBF8', darkBg: '#30283D' },
  shorekeeper: { main: '#72ACD9', secondary: '#597DBB', lightBg: '#E5F1FA', darkBg: '#202E43' },
};

/** 현재 모드에서 쓸 수 있게 밝기·대비를 맞춘 캐릭터 테마 */
export interface ResolvedCharacterTheme {
  /** 채움색(버튼·내 말풍선). 모드와 무관하게 캐릭터 고유색 */
  fill: string;
  /** fill 위의 글자색 */
  onFill: string;
  /** 배경 위에서 글자·아이콘으로 쓰는 포인트색(대비 4.5 이상으로 보정) */
  accent: string;
  secondary: string;
  /** 캐릭터 영역 배경(대표 이미지·상세·비주얼 장면) */
  background: string;
  /** 배경보다 한 단계 짙거나 옅은 영역(대사창 바탕 등) */
  backgroundDeep: string;
  /** 은은한 선택·강조 바탕 */
  soft: string;
}

export function resolveCharacterTheme(ch: Pick<Character, 'id'> | undefined, scheme: Scheme): ResolvedCharacterTheme {
  const p = paletteFor(scheme);
  const d = ch ? CHARACTER_THEME_DATA[ch.id] : undefined;
  const main = d?.main ?? p.accent;
  const bg = d ? (scheme === 'dark' ? d.darkBg : d.lightBg) : p.bgAlt;
  return {
    fill: main,
    onFill: onColor(main),
    accent: ensureContrast(main, p.bg, 4.5),
    secondary: d?.secondary ?? p.textDim,
    background: bg,
    backgroundDeep: scheme === 'dark' ? mix(bg, '#000000', 0.25) : mix(bg, main, 0.12),
    soft: alpha(main, scheme === 'dark' ? 0.18 : 0.16),
  };
}
