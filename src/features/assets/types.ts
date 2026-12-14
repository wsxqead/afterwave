import type { ImageSource } from 'expo-image';
import type { Emotion } from '@/types';

/** Metro 정적 require 결과(number) 또는 {uri}. 웹·Android 공통 참조 타입. */
export type AssetSource = number | ImageSource;

export interface CharacterAssets {
  portrait?: AssetSource;
  bust?: AssetSource;
  splash?: AssetSource;
  fullBody?: AssetSource;
  background?: AssetSource;
  expressions?: Partial<Record<Emotion, AssetSource>>;
}

/** 캐릭터 id → 로컬 이미지 (scripts/gen-local-assets.mjs가 생성) */
export type LocalAssetMap = Record<string, CharacterAssets>;
