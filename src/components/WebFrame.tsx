import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { colors } from '@/theme/tokens';

/** 웹(PC 브라우저)에서만 모바일 레이아웃을 적절한 너비로 가운데 표시한다. 네이티브에서는 아무 것도 하지 않는다. */
export const WEB_MAX_WIDTH = 520;

export function WebFrame({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={styles.outer}>
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center', backgroundColor: colors.bgDeep },
  inner: { flex: 1, width: '100%', maxWidth: WEB_MAX_WIDTH, overflow: 'hidden', backgroundColor: colors.bg },
});
