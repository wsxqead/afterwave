import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WEB_MAX_WIDTH } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { useBoxSize } from '@/utils/useBoxSize';

export { WEB_MAX_WIDTH };

/** 낮고 넓은 화면(가로로 누운 폰)에서 가로 레이아웃을 쓸 수 있도록 프레임을 넓히는 기준 */
const LANDSCAPE_MAX_WIDTH = 1100;

/**
 * 웹(PC 브라우저)에서만 모바일 레이아웃을 적절한 너비로 가운데 표시한다. 네이티브에서는 아무 것도 하지 않는다.
 * 높이가 낮고 폭이 넓은 영역(모바일 가로 모드)에서는 가로 레이아웃을 쓸 수 있게 프레임을 넓힌다. 창 크기가 아니라 영역 크기로 판단한다.
 */
export function WebFrame({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const [box, onLayout] = useBoxSize();
  if (Platform.OS !== 'web') return <>{children}</>;
  const landscapePhone = box.h > 0 && box.h < 520 && box.w > box.h * 1.3;
  return (
    <View style={[styles.outer, { backgroundColor: c.frame }]} onLayout={onLayout}>
      <View style={[styles.inner, { backgroundColor: c.bg, maxWidth: landscapePhone ? LANDSCAPE_MAX_WIDTH : WEB_MAX_WIDTH }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center' },
  inner: { flex: 1, width: '100%', overflow: 'hidden' },
});
