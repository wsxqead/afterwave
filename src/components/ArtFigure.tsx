import { useMemo } from 'react';
import { View, type ImageStyle, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import type { Emotion } from '@/types';
import { getArt, type ArtVariant } from '@/features/assets';
import { artMeta } from '@/features/assets/artMeta';
import type { ArtBox } from '@/features/assets/types';
import { useBoxSize } from '@/utils/useBoxSize';

interface Props {
  characterId: string;
  /** 이미지 용도(폴백 순서 결정). 기본 visual */
  variant?: ArtVariant;
  /** 비주얼 대화의 감정(감정 이미지가 있을 때만 쓰임) */
  emotion?: Emotion;
  /**
   * 배치 방식 — 모두 원본 비율을 유지하고 **실제 캐릭터 영역(투명 여백 제외)** 을 기준으로 계산한다.
   *  - contain: 캐릭터 전체가 영역 안에 들어오게(전신·상세)
   *  - cover: 영역을 캐릭터로 가득 채우고 넘치는 쪽은 잘라냄(상반신·카드·비주얼 장면). 머리 위쪽은 항상 보존.
   */
  fit?: 'contain' | 'cover';
  /** 캐릭터 영역을 놓을 세로 위치 */
  anchor?: 'top' | 'center' | 'bottom';
  /** contain에서 영역 대비 캐릭터가 차지할 비율(0~1, 기본 0.96) */
  fill?: number;
  /** 위쪽 여유(영역 높이 대비 비율). 머리 장식이 잘리지 않게 한다 */
  padTop?: number;
  /** 가로 위치 보정(영역 너비 대비 비율, -0.5~0.5) */
  offsetX?: number;
  style?: ViewStyle;
  /** 이미지가 없을 때 대신 보여줄 요소 */
  fallback?: React.ReactNode;
}

const FULL: ArtBox = { w: 1, h: 1, x0: 0, y0: 0, x1: 1, y1: 1 };

/**
 * 캐릭터 이미지를 영역에 맞춰 표시한다. 원본 이미지를 변환·재가공하지 않고 크기와 위치만 계산한다.
 * 캐릭터마다 투명 여백이 달라도(예: 릴리 전신) 실제 캐릭터가 같은 크기 규칙으로 보이게 한다.
 */
export function ArtFigure({ characterId, variant = 'visual', emotion, fit = 'contain', anchor = 'bottom', fill = 0.96, padTop = 0.02, offsetX = 0, style, fallback }: Props) {
  const [size, onLayout] = useBoxSize();
  const art = useMemo(() => getArt(characterId, variant, emotion), [characterId, variant, emotion]);
  const meta = art && art.kind !== 'expression' ? artMeta[characterId]?.[art.kind] : undefined;
  if (!art) return <View style={style}>{fallback ?? null}</View>;

  const { w: W, h: H } = size;
  const m = meta ?? FULL;
  let imgStyle: ImageStyle | null = null;
  if (W > 0 && H > 0) {
    if (!meta) {
      // 크기 정보가 없는 이미지(감정 이미지 등): 영역 안에 비율 유지로 표시
      imgStyle = { position: 'absolute', left: 0, top: 0, width: W, height: H };
    } else {
      const bw = m.w * (m.x1 - m.x0);
      const bh = m.h * (m.y1 - m.y0);
      const s = fit === 'contain' ? Math.min((W * fill) / bw, (H * fill) / bh) : Math.max(W / bw, H / bh);
      const iw = m.w * s;
      const ih = m.h * s;
      const cx = ((m.x0 + m.x1) / 2) * iw;
      const left = W / 2 - cx + offsetX * W;
      const top0 = m.y0 * ih;
      const bottom0 = m.y1 * ih;
      let top: number;
      if (fit === 'cover' || anchor === 'top') top = H * padTop - top0;
      else if (anchor === 'bottom') top = H - (H * 0.01) - bottom0;
      else top = H / 2 - (top0 + bottom0) / 2;
      imgStyle = { position: 'absolute', left, top, width: iw, height: ih };
    }
  }
  return (
    <View style={[{ overflow: 'hidden' }, style]} onLayout={onLayout}>
      {imgStyle ? <Image source={art.source} style={imgStyle} contentFit={meta ? 'fill' : 'contain'} transition={0} /> : null}
    </View>
  );
}
