import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';
import { fontSize, fontWeight, radius, touch } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

interface Props {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  /** 캐릭터 포인트색(primary에서만 사용). 없으면 앱 공통 포인트색 */
  fill?: { fill: string; onFill: string };
  /** 가로로 꽉 채움 */
  block?: boolean;
  compact?: boolean;
}

export function Button({ label, onPress, icon, variant = 'primary', disabled, fill, block, compact }: Props) {
  const { c } = useTheme();
  let bg = 'transparent';
  let fg = c.text;
  if (variant === 'primary') {
    bg = fill?.fill ?? c.accent;
    fg = fill?.onFill ?? c.onAccent;
  } else if (variant === 'secondary') bg = c.surfaceMuted;
  else if (variant === 'danger') {
    bg = c.dangerSoft;
    fg = c.danger;
  } else fg = c.accent;
  if (disabled) {
    bg = variant === 'ghost' ? 'transparent' : c.disabledBg;
    fg = c.disabledText;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: compact ? 38 : touch + 2,
        borderRadius: radius.md,
        paddingHorizontal: compact ? 14 : 20,
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: block ? 'stretch' : 'flex-start',
        backgroundColor: bg,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {icon}
      <Text style={{ color: fg, fontSize: compact ? fontSize.small : fontSize.body, fontWeight: fontWeight.semibold }}>{label}</Text>
    </Pressable>
  );
}
