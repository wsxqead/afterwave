import type { Emotion } from '@/types';
import type { AssetSource, LocalAssetMap } from './types';

export type ArtKind = 'expression' | 'bust' | 'splash' | 'fullBody' | 'portrait';
export interface ResolvedArt {
  source: AssetSource;
  kind: ArtKind;
}

/**
 * 대표 이미지 용도. 용도마다 폴백 순서가 다르다 (모두 마지막은 null → placeholder).
 *  - visual: 비주얼 대화.  감정 → neutral → bust → fullBody → portrait → splash
 *  - hero:   홈 대표 캐릭터. bust → fullBody → portrait → splash
 *  - card:   캐릭터 목록 카드(3:4). bust → portrait → fullBody → splash
 *  - detail: 캐릭터 상세.   fullBody → bust → portrait → splash
 *  - splash: 소개 일러스트. splash → bust → fullBody → portrait
 *  - portrait: 프로필 이미지 확대. portrait → bust → fullBody → splash
 */
export type ArtVariant = 'visual' | 'hero' | 'card' | 'detail' | 'splash' | 'portrait';

const CHAIN: Record<ArtVariant, Exclude<ArtKind, 'expression'>[]> = {
  visual: ['bust', 'fullBody', 'portrait', 'splash'],
  hero: ['bust', 'fullBody', 'portrait', 'splash'],
  card: ['bust', 'portrait', 'fullBody', 'splash'],
  detail: ['fullBody', 'bust', 'portrait', 'splash'],
  splash: ['splash', 'bust', 'fullBody', 'portrait'],
  portrait: ['portrait', 'bust', 'fullBody', 'splash'],
};

/** 작은 프로필(아바타)용: portrait → bust → fullBody → splash. 감정 이미지는 쓰지 않는다. */
export function resolveAvatar(map: LocalAssetMap, characterId: string): AssetSource | null {
  const a = map[characterId];
  return a?.portrait ?? a?.bust ?? a?.fullBody ?? a?.splash ?? null;
}

/** 감정 이미지(선택 사항)는 visual 용도에서만 쓴다. 없으면 기본 이미지로 넘어간다. */
export function resolveArt(
  map: LocalAssetMap,
  characterId: string,
  variant: ArtVariant = 'visual',
  emotion?: Emotion,
): ResolvedArt | null {
  const a = map[characterId];
  if (!a) return null;
  if (variant === 'visual') {
    const ex = a.expressions;
    if (emotion && ex?.[emotion]) return { source: ex[emotion]!, kind: 'expression' };
    if (ex?.neutral) return { source: ex.neutral, kind: 'expression' };
  }
  for (const kind of CHAIN[variant]) {
    const source = a[kind];
    if (source) return { source, kind };
  }
  return null;
}

export function resolveBackground(map: LocalAssetMap, characterId: string): AssetSource | null {
  return map[characterId]?.background ?? null;
}
