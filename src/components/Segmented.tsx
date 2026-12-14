import { Pressable, Text, View } from 'react-native';
import { fontSize, fontWeight, radius } from '@/theme/tokens';
import { useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';

interface Props<T extends string> {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
  /** 선택 항목의 채움색(기본: 앱 포인트색) */
  fill?: { fill: string; onFill: string };
  compact?: boolean;
}

/** 간결한 분할 선택(모드 전환 등) */
export function Segmented<T extends string>({ options, value, onChange, fill, compact }: Props<T>) {
  const s = useStyles(styles);
  const { c } = useTheme();
  return (
    <View style={s.box}>
      {options.map(([k, label]) => {
        const on = k === value;
        return (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(k)}
            style={[s.item, compact && s.itemCompact, on && { backgroundColor: fill?.fill ?? c.accent }]}
          >
            <Text style={[s.text, compact && { fontSize: fontSize.small - 1 }, on && { color: fill?.onFill ?? c.onAccent }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = (t: Theme) => ({
  box: { flexDirection: 'row' as const, backgroundColor: t.c.surfaceMuted, borderRadius: radius.pill, padding: 3 },
  item: { minHeight: 34, paddingHorizontal: 14, borderRadius: radius.pill, alignItems: 'center' as const, justifyContent: 'center' as const, flex: 1 },
  itemCompact: { minHeight: 30, paddingHorizontal: 8, flex: undefined },
  text: { color: t.c.textDim, fontSize: fontSize.small, fontWeight: fontWeight.semibold },
});
