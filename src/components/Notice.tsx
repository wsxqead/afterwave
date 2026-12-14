import { Text, View } from 'react-native';
import { Info } from 'lucide-react-native';
import { fontSize, fontWeight, koWrap, radius } from '@/theme/tokens';
import { useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';

/** 미구현·준비 중 안내. 동작하는 것처럼 가장하지 않되 테두리 상자로 강조하지 않는다. */
export function Notice({ title, children }: { title?: string; children: string }) {
  const { c } = useTheme();
  const s = useStyles(styles);
  return (
    <View style={s.box}>
      <Info size={16} color={c.textDim} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 2 }}>
        {title ? <Text style={s.title}>{title}</Text> : null}
        <Text style={s.body}>{children}</Text>
      </View>
    </View>
  );
}

const styles = (t: Theme) => ({
  box: { flexDirection: 'row' as const, gap: 10, backgroundColor: t.c.surfaceMuted, borderRadius: radius.md, padding: 14 },
  title: { color: t.c.text, fontWeight: fontWeight.semibold, fontSize: fontSize.small },
  body: { color: t.c.textDim, fontSize: fontSize.small, lineHeight: 19, ...koWrap },
});
