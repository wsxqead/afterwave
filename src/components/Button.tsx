import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, touch } from '@/theme/tokens';

interface Props {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  variant?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  accent?: string;
}

export function Button({ label, onPress, icon, variant = 'primary', disabled, accent }: Props) {
  const bg = variant === 'primary' ? (accent ?? colors.lavender) : variant === 'danger' ? 'rgba(255,138,155,0.14)' : colors.surfaceStrong;
  const fg = variant === 'primary' ? '#14112E' : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }]}
    >
      {icon}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: touch,
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 15, fontWeight: '700' },
});
