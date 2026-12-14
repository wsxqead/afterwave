import { Children, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { fontSize, fontWeight, radius } from '@/theme/tokens';
import { useStyles, type Theme } from '@/theme/ThemeProvider';

/** 설정 화면용 묶음 목록: 작은 제목 + 구분선으로 나뉜 행들. 행마다 카드·테두리를 두르지 않는다. */
export function Section({ title, children, footer }: { title?: string; children: ReactNode; footer?: string }) {
  const s = useStyles(styles);
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={s.wrap}>
      {title ? <Text style={s.title}>{title}</Text> : null}
      <View style={s.box}>
        {rows.map((row, i) => (
          <View key={i}>
            {i > 0 ? <View style={s.divider} /> : null}
            {row}
          </View>
        ))}
      </View>
      {footer ? <Text style={s.footer}>{footer}</Text> : null}
    </View>
  );
}

const styles = (t: Theme) => ({
  wrap: { gap: 8 },
  title: { color: t.c.textDim, fontSize: fontSize.small, fontWeight: fontWeight.medium, paddingHorizontal: 16 },
  box: { backgroundColor: t.c.bgAlt, borderRadius: radius.lg, overflow: 'hidden' as const },
  divider: { height: 1, backgroundColor: t.c.divider },
  footer: { color: t.c.textFaint, fontSize: fontSize.caption + 1, lineHeight: 17, paddingHorizontal: 16 },
});
