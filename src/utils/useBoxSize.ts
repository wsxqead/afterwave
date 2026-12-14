import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** 창이 아니라 영역의 실제 크기로 레이아웃을 판단한다(웹에서 모바일 폭 프레임 안에서도 올바르게 동작). */
export function useBoxSize(): [{ w: number; h: number }, (e: LayoutChangeEvent) => void] {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((s) => (Math.abs(s.w - width) < 0.5 && Math.abs(s.h - height) < 0.5 ? s : { w: width, h: height }));
  }, []);
  return [size, onLayout];
}
