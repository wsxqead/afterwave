import type { Emotion } from '@/types';
import type { AssetSource, LocalAssetMap } from './types';

export type ArtKind = 'expression' | 'splash' | 'fullBody' | 'portrait';
export interface ResolvedArt {
  source: AssetSource;
  kind: ArtKind;
}

/** 작은 프로필(아바타)용: portrait → splash → fullBody. 감정 이미지는 쓰지 않는다. */
export function resolveAvatar(map: LocalAssetMap, characterId: string): AssetSource | null {
  const a = map[characterId];
  return a?.portrait ?? a?.splash ?? a?.fullBody ?? null;
}

/**
 * 대표 이미지 영역용 폴백 체인.
 *  - 감정 지정 시: expressions[감정] → expressions.neutral → splash → fullBody → portrait
 *  - 감정 없음:    splash → fullBody → expressions.neutral → portrait
 * 아무것도 없으면 null(호출부에서 placeholder).
 */
export function resolveArt(map: LocalAssetMap, characterId: string, emotion?: Emotion): ResolvedArt | null {
  const a = map[characterId];
  if (!a) return null;
  const ex = a.expressions;
  if (emotion && ex?.[emotion]) return { source: ex[emotion]!, kind: 'expression' };
  if (emotion && ex?.neutral) return { source: ex.neutral, kind: 'expression' };
  if (a.splash) return { source: a.splash, kind: 'splash' };
  if (a.fullBody) return { source: a.fullBody, kind: 'fullBody' };
  if (!emotion && ex?.neutral) return { source: ex.neutral, kind: 'expression' };
  if (a.portrait) return { source: a.portrait, kind: 'portrait' };
  return null;
}

export function resolveBackground(map: LocalAssetMap, characterId: string): AssetSource | null {
  return map[characterId]?.background ?? null;
}
