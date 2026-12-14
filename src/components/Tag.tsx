import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/theme/tokens';

export function Tag({ label, color = colors.lavender }: { label: string; color?: string }) {
  return (
    <View style={[styles.tag, { borderColor: color + '88' }]}>
      <Text style={{ color, fontSize: 11, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.04)' },
});
