import type { Emotion } from '@/types';
import { localAssets } from '@/generated/localAssets';
import { resolveArt, resolveAvatar, resolveBackground } from './resolve';

export type { AssetSource, CharacterAssets, LocalAssetMap } from './types';
export type { ArtKind, ResolvedArt } from './resolve';

/** 로컬 이미지가 있으면 반환, 없으면 null → 호출부에서 placeholder 표시 */
export const getAvatarSource = (characterId: string) => resolveAvatar(localAssets, characterId);
export const getArt = (characterId: string, emotion?: Emotion) => resolveArt(localAssets, characterId, emotion);
export const getBackground = (characterId: string) => resolveBackground(localAssets, characterId);
