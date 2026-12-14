import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Check, ChevronRight } from 'lucide-react-native';
import { fontSize, fontWeight, touch } from '@/theme/tokens';
import { useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';

interface Props {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  /** 오른쪽에 표시할 현재 값(문자열) */
  value?: string;
  onPress?: () => void;
  /** 직접 지정한 오른쪽 요소(스위치 등) */
  right?: ReactNode;
  /** 선택 목록용 체크 표시 */
  selected?: boolean;
  danger?: boolean;
  accessibilityRole?: 'button' | 'radio' | 'switch';
}

/** 설정·선택 목록의 한 행 */
export function ListRow({ title, subtitle, icon, value, onPress, right, selected, danger, accessibilityRole }: Props) {
  const { c } = useTheme();
  const s = useStyles(styles);
  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress ? (accessibilityRole ?? 'button') : undefined}
      accessibilityState={selected !== undefined ? { selected } : undefined}
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: c.surfaceMuted }]}
    >
      {icon ? <View style={s.icon}>{icon}</View> : null}
      <View style={{ flex: 1 }}>
        <Text style={[s.title, danger && { color: c.danger }]}>{title}</Text>
        {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}
      </View>
      {value ? <Text style={s.value}>{value}</Text> : null}
      {right ?? (selected ? <Check color={c.accent} size={20} /> : onPress && selected === undefined ? <ChevronRight color={c.textFaint} size={18} /> : null)}
    </Pressable>
  );
}

const styles = (t: Theme) => ({
  row: { minHeight: touch + 6, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  icon: { width: 24, alignItems: 'center' as const },
  title: { color: t.c.text, fontSize: fontSize.body, fontWeight: fontWeight.regular },
  sub: { color: t.c.textDim, fontSize: fontSize.small - 1, marginTop: 2, lineHeight: 17 },
  value: { color: t.c.textDim, fontSize: fontSize.small },
});
