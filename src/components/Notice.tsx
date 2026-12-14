import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/theme/tokens';

/** 미구현 기능 안내. 동작하는 것처럼 가장하지 않는다. */
export function Notice({ title = '아직 구현되지 않았어요', children }: { title?: string; children: string }) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: 'rgba(255,210,122,0.08)',
    borderColor: 'rgba(255,210,122,0.35)',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 14,
    gap: 4,
  },
  title: { color: colors.warn, fontWeight: '700', fontSize: 14 },
  body: { color: colors.textDim, fontSize: 13, lineHeight: 19 },
});
