/** 색상 계산 유틸과 라이트·다크 팔레트. 화면 코드는 색을 직접 쓰지 않고 useTheme().c 의 토큰만 쓴다. */

export const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  const n = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
};
export const rgbToHex = (r: number, g: number, b: number): string =>
  '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

/** a 색에 b 색을 t(0~1)만큼 섞는다 */
export const mix = (a: string, b: string, t: number): string => {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
};

/** #RRGGBB + 투명도(0~1) → rgba() 문자열 */
export const alpha = (hex: string, a: number): string => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

const lin = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};
export const luminance = (hex: string): number => {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
/** WCAG 대비비 (1~21) */
export const contrast = (a: string, b: string): number => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

/** 배경 위에서 글자로 쓸 수 있도록 fg의 밝기를 조정해 최소 대비비를 맞춘다(배경이 밝으면 어둡게, 어두우면 밝게). */
export const ensureContrast = (fg: string, bg: string, min = 4.5): string => {
  if (contrast(fg, bg) >= min) return fg;
  const toward = luminance(bg) > 0.4 ? '#000000' : '#FFFFFF';
  for (let t = 0.06; t <= 1.001; t += 0.06) {
    const c = mix(fg, toward, t);
    if (contrast(c, bg) >= min) return c;
  }
  return toward;
};

/** 채움색 위에 올릴 글자색(어두운/밝은 중 대비가 큰 쪽) */
export const onColor = (fill: string): string => (contrast(fill, '#1C1B21') >= contrast(fill, '#FFFFFF') ? '#1C1B21' : '#FFFFFF');

export type Scheme = 'light' | 'dark';

export interface Palette {
  /** 화면 배경 */
  bg: string;
  /** 보조 배경(묶음 목록·섹션·상단 영역) */
  bgAlt: string;
  /** 카드·입력창·말풍선 바탕 */
  surface: string;
  /** 보조 버튼·입력창 채움·구분 영역 */
  surfaceMuted: string;
  text: string;
  textDim: string;
  textFaint: string;
  /** 구분선 */
  divider: string;
  /** 앱 공통 포인트(캐릭터와 무관한 선택·버튼) */
  accent: string;
  onAccent: string;
  /** 선택된 항목의 배경 */
  selected: string;
  disabledBg: string;
  disabledText: string;
  danger: string;
  dangerSoft: string;
  warn: string;
  /** 이미지 위 글자·아이콘 가독성을 위한 반투명 막 */
  scrim: string;
  /** 웹 프레임 바깥 배경 */
  frame: string;
}

export const lightPalette: Palette = {
  bg: '#F8F7FA',
  bgAlt: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEDF3',
  text: '#282630',
  // 기준값 #777580은 화면 배경(#F8F7FA) 위에서 대비 4.2라 가독성을 위해 조금 어둡게 조정(대비 4.5 이상)
  textDim: '#6B6974',
  textFaint: '#9A97A3',
  divider: '#E5E2E9',
  accent: '#6B5DA6',
  onAccent: '#FFFFFF',
  selected: 'rgba(107,93,166,0.10)',
  disabledBg: '#E7E4EB',
  disabledText: '#A5A2AD',
  danger: '#C93A55',
  dangerSoft: 'rgba(201,58,85,0.10)',
  warn: '#9A6A12',
  scrim: 'rgba(248,247,250,0.80)',
  frame: '#E8E5ED',
};

export const darkPalette: Palette = {
  bg: '#15171D',
  bgAlt: '#202229',
  surface: '#202229',
  surfaceMuted: '#2A2D36',
  text: '#F0EDF2',
  textDim: '#A5A2AD',
  textFaint: '#7D7A86',
  divider: '#30323B',
  accent: '#B9AAF0',
  onAccent: '#1B1730',
  selected: 'rgba(185,170,240,0.14)',
  disabledBg: '#2A2D36',
  disabledText: '#6C6A75',
  danger: '#FF8A9B',
  dangerSoft: 'rgba(255,138,155,0.14)',
  warn: '#E3B866',
  scrim: 'rgba(21,23,29,0.78)',
  frame: '#0E0F13',
};

export const paletteFor = (scheme: Scheme): Palette => (scheme === 'dark' ? darkPalette : lightPalette);
