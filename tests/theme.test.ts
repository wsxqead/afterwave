import { describe, expect, it } from 'vitest';
import { ensureContrast, contrast, darkPalette, lightPalette, mix, onColor } from '@/theme/colors';
import { CHARACTER_THEME_DATA, resolveCharacterTheme } from '@/theme/characterThemes';
import { ACTIVE_CHARACTERS } from '@/features/characters';
import { artMeta } from '@/features/assets/artMeta';
import { resolveArt } from '@/features/assets/resolve';
import type { LocalAssetMap } from '@/features/assets/types';

describe('라이트·다크 팔레트', () => {
  it('요청한 기준 색상을 따른다', () => {
    expect(lightPalette).toMatchObject({ bg: '#F8F7FA', bgAlt: '#FFFFFF', text: '#282630', textDim: '#6B6974', divider: '#E5E2E9' });
    expect(darkPalette).toMatchObject({ bg: '#15171D', bgAlt: '#202229', text: '#F0EDF2', textDim: '#A5A2AD', divider: '#30323B' });
  });
  it('기본 텍스트·보조 텍스트가 화면·보조 배경 위에서 읽을 수 있는 대비를 가진다 (WCAG AA)', () => {
    for (const p of [lightPalette, darkPalette]) {
      for (const bg of [p.bg, p.bgAlt, p.surfaceMuted]) {
        expect(contrast(p.text, bg)).toBeGreaterThanOrEqual(7);
        expect(contrast(p.textDim, bg)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.danger, p.bg)).toBeGreaterThanOrEqual(3.5);
    }
  });
  it('색 보정 유틸', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21, 0);
    expect(contrast(ensureContrast('#E8A0BD', '#F8F7FA', 4.5), '#F8F7FA')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(onColor('#E8A0BD'), '#E8A0BD')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('캐릭터별 테마', () => {
  it('요청한 5명의 색상 표를 그대로 담는다', () => {
    expect(CHARACTER_THEME_DATA.aemeath).toEqual({ main: '#E8A0BD', secondary: '#BCE9F3', lightBg: '#F7E8EF', darkBg: '#302630' });
    expect(CHARACTER_THEME_DATA.cartethyia).toEqual({ main: '#C8B18B', secondary: '#7799CF', lightBg: '#F1EFE8', darkBg: '#283346' });
    expect(CHARACTER_THEME_DATA.hsin).toEqual({ main: '#BE4654', secondary: '#D4BA8C', lightBg: '#F5E8E5', darkBg: '#39272C' });
    expect(CHARACTER_THEME_DATA.lily).toEqual({ main: '#AA91D0', secondary: '#E3BCD9', lightBg: '#F1EBF8', darkBg: '#30283D' });
    expect(CHARACTER_THEME_DATA.shorekeeper).toEqual({ main: '#72ACD9', secondary: '#597DBB', lightBg: '#E5F1FA', darkBg: '#202E43' });
  });
  it('활성 캐릭터 전원이 테마 데이터를 가지고, 모드별 배경이 다르다', () => {
    for (const ch of ACTIVE_CHARACTERS) {
      const l = resolveCharacterTheme(ch, 'light');
      const d = resolveCharacterTheme(ch, 'dark');
      expect(CHARACTER_THEME_DATA[ch.id], ch.id).toBeDefined();
      expect(l.background).toBe(CHARACTER_THEME_DATA[ch.id]!.lightBg);
      expect(d.background).toBe(CHARACTER_THEME_DATA[ch.id]!.darkBg);
    }
  });
  it('모든 캐릭터·모드에서 버튼 글자와 포인트 글자의 대비가 충분하다', () => {
    for (const ch of ACTIVE_CHARACTERS)
      for (const scheme of ['light', 'dark'] as const) {
        const th = resolveCharacterTheme(ch, scheme);
        const p = scheme === 'dark' ? darkPalette : lightPalette;
        expect(contrast(th.onFill, th.fill), `${ch.id} ${scheme} 버튼`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(th.accent, p.bg), `${ch.id} ${scheme} 포인트 글자`).toBeGreaterThanOrEqual(4.5);
      }
  });
  it('데이터가 없는 캐릭터(예: Cycle 2)는 앱 공통 포인트색으로 대체된다', () => {
    const th = resolveCharacterTheme({ id: 'iuno' }, 'dark');
    expect(th.fill).toBe(darkPalette.accent);
  });
});

describe('이미지 표시 메타데이터', () => {
  const ids = ['aemeath', 'cartethyia', 'hsin', 'lily', 'shorekeeper'];
  it('Cycle 1 5명 × 4종 모두 측정값을 가진다', () => {
    for (const id of ids) for (const k of ['portrait', 'bust', 'fullBody', 'splash'] as const) expect(artMeta[id]?.[k], `${id}.${k}`).toBeDefined();
  });
  it('경계 상자가 유효하다 (0 ≤ x0 < x1 ≤ 1, 0 ≤ y0 < y1 ≤ 1)', () => {
    for (const id of ids)
      for (const m of Object.values(artMeta[id]!)) {
        expect(m!.x0).toBeGreaterThanOrEqual(0);
        expect(m!.x1).toBeLessThanOrEqual(1);
        expect(m!.x1).toBeGreaterThan(m!.x0);
        expect(m!.y1).toBeGreaterThan(m!.y0);
        expect(m!.w).toBeGreaterThan(0);
      }
  });
  it('릴리 전신은 이미지 폭의 절반 정도만 캐릭터가 차지한다(투명 여백이 큼) — 표시 시 이 영역 기준으로 확대한다', () => {
    const m = artMeta.lily!.fullBody!;
    expect(m.x1 - m.x0).toBeLessThan(0.55);
  });
  it("'portrait' 용도는 portrait → bust → fullBody → splash 순서", () => {
    const map: LocalAssetMap = { a: { bust: 4, splash: 2 } };
    expect(resolveArt(map, 'a', 'portrait')?.kind).toBe('bust');
    expect(resolveArt({ a: { portrait: 1, bust: 4 } }, 'a', 'portrait')?.kind).toBe('portrait');
  });
});
