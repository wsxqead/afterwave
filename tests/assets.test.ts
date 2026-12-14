import { describe, expect, it } from 'vitest';
import { resolveArt, resolveAvatar, resolveBackground } from '@/features/assets/resolve';
import type { LocalAssetMap } from '@/features/assets/types';

const img = (n: number) => n; // 테스트용 가짜 소스(Metro require 결과는 number)

describe('로컬 이미지 폴백', () => {
  it('이미지가 없으면 모두 null (placeholder)', () => {
    expect(resolveAvatar({}, 'aemeath')).toBeNull();
    expect(resolveArt({}, 'aemeath')).toBeNull();
    expect(resolveArt({}, 'aemeath', 'visual', 'happy')).toBeNull();
    expect(resolveBackground({}, 'aemeath')).toBeNull();
  });
  it('아바타: portrait → bust → fullBody → splash', () => {
    expect(resolveAvatar({ a: { portrait: img(1), bust: img(4) } }, 'a')).toBe(1);
    expect(resolveAvatar({ a: { bust: img(4), fullBody: img(3) } }, 'a')).toBe(4);
    expect(resolveAvatar({ a: { fullBody: img(3), splash: img(2) } }, 'a')).toBe(3);
    expect(resolveAvatar({ a: { splash: img(2) } }, 'a')).toBe(2);
    expect(resolveAvatar({ a: { expressions: { happy: img(9) } } }, 'a')).toBeNull(); // 감정 이미지는 아바타에 쓰지 않음
  });
  const full: LocalAssetMap = {
    a: { portrait: img(1), splash: img(2), fullBody: img(3), bust: img(4), expressions: { neutral: img(10), happy: img(11) } },
  };
  const basic: LocalAssetMap = { a: { portrait: img(1), splash: img(2), fullBody: img(3), bust: img(4) } };
  it('visual: 감정 → neutral → bust → fullBody → portrait → splash', () => {
    expect(resolveArt(full, 'a', 'visual', 'happy')).toEqual({ source: 11, kind: 'expression' });
    expect(resolveArt(full, 'a', 'visual', 'sad')).toEqual({ source: 10, kind: 'expression' });
    expect(resolveArt(full, 'a')).toEqual({ source: 10, kind: 'expression' });
    expect(resolveArt(basic, 'a', 'visual', 'happy')).toEqual({ source: 4, kind: 'bust' });
    expect(resolveArt({ a: { fullBody: img(3), portrait: img(1), splash: img(2) } }, 'a')).toEqual({ source: 3, kind: 'fullBody' });
    expect(resolveArt({ a: { portrait: img(1), splash: img(2) } }, 'a')).toEqual({ source: 1, kind: 'portrait' });
    expect(resolveArt({ a: { splash: img(2) } }, 'a')).toEqual({ source: 2, kind: 'splash' });
  });
  it('감정 이미지는 visual 외 용도에서 쓰지 않는다', () => {
    expect(resolveArt(full, 'a', 'hero')?.kind).toBe('bust');
    expect(resolveArt(full, 'a', 'detail', 'happy')?.kind).toBe('fullBody');
  });
  it('용도별 우선순위: hero/card=bust, detail=fullBody, splash=splash', () => {
    expect(resolveArt(basic, 'a', 'hero')?.kind).toBe('bust');
    expect(resolveArt(basic, 'a', 'card')?.kind).toBe('bust');
    expect(resolveArt(basic, 'a', 'detail')?.kind).toBe('fullBody');
    expect(resolveArt(basic, 'a', 'splash')?.kind).toBe('splash');
  });
  it('용도별 폴백', () => {
    expect(resolveArt({ a: { portrait: img(1), splash: img(2) } }, 'a', 'card')?.kind).toBe('portrait');
    expect(resolveArt({ a: { portrait: img(1), splash: img(2) } }, 'a', 'detail')?.kind).toBe('portrait');
    expect(resolveArt({ a: { portrait: img(1) } }, 'a', 'splash')?.kind).toBe('portrait');
  });
  it('다른 캐릭터의 이미지는 섞이지 않는다', () => {
    expect(resolveArt(full, 'b')).toBeNull();
    expect(resolveAvatar(full, 'b')).toBeNull();
  });
  it('배경', () => {
    expect(resolveBackground({ a: { background: img(7) } }, 'a')).toBe(7);
  });
});
