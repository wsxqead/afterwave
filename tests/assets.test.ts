import { describe, expect, it } from 'vitest';
import { resolveArt, resolveAvatar, resolveBackground } from '@/features/assets/resolve';
import type { LocalAssetMap } from '@/features/assets/types';

const img = (n: number) => n; // 테스트용 가짜 소스(Metro require 결과는 number)

describe('로컬 이미지 폴백', () => {
  it('이미지가 없으면 모두 null (placeholder)', () => {
    expect(resolveAvatar({}, 'aemeath')).toBeNull();
    expect(resolveArt({}, 'aemeath')).toBeNull();
    expect(resolveArt({}, 'aemeath', 'happy')).toBeNull();
    expect(resolveBackground({}, 'aemeath')).toBeNull();
  });
  it('아바타: portrait → splash → fullBody', () => {
    expect(resolveAvatar({ a: { portrait: img(1), splash: img(2) } }, 'a')).toBe(1);
    expect(resolveAvatar({ a: { splash: img(2), fullBody: img(3) } }, 'a')).toBe(2);
    expect(resolveAvatar({ a: { fullBody: img(3) } }, 'a')).toBe(3);
    expect(resolveAvatar({ a: { expressions: { happy: img(9) } } }, 'a')).toBeNull(); // 감정 이미지는 아바타에 쓰지 않음
  });
  const full: LocalAssetMap = {
    a: { portrait: img(1), splash: img(2), fullBody: img(3), expressions: { neutral: img(10), happy: img(11) } },
  };
  it('감정 없음: splash 우선', () => {
    expect(resolveArt(full, 'a')).toEqual({ source: 2, kind: 'splash' });
  });
  it('감정 이미지가 있으면 그 감정, 없는 감정은 neutral → splash', () => {
    expect(resolveArt(full, 'a', 'happy')).toEqual({ source: 11, kind: 'expression' });
    expect(resolveArt(full, 'a', 'sad')).toEqual({ source: 10, kind: 'expression' });
    const noNeutral: LocalAssetMap = { a: { splash: img(2), expressions: { happy: img(11) } } };
    expect(resolveArt(noNeutral, 'a', 'sad')).toEqual({ source: 2, kind: 'splash' });
  });
  it('감정 이미지가 하나도 없을 때 기본 이미지(splash/fullBody/portrait)로 대체', () => {
    expect(resolveArt({ a: { fullBody: img(3), portrait: img(1) } }, 'a', 'happy')).toEqual({ source: 3, kind: 'fullBody' });
    expect(resolveArt({ a: { portrait: img(1) } }, 'a', 'happy')).toEqual({ source: 1, kind: 'portrait' });
  });
  it('다른 캐릭터의 이미지는 섞이지 않는다', () => {
    expect(resolveArt(full, 'b')).toBeNull();
    expect(resolveAvatar(full, 'b')).toBeNull();
  });
  it('배경', () => {
    expect(resolveBackground({ a: { background: img(7) } }, 'a')).toBe(7);
  });
});
