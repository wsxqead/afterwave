import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { fontSize, fontWeight, touch } from '@/theme/tokens';
import { useStyles, useTheme } from '@/theme/ThemeProvider';

interface Props {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  /** 제목 앞(뒤로 가기 다음)에 놓을 요소: 대화 화면의 캐릭터 프로필 등 */
  leading?: ReactNode;
  back?: boolean;
  /** 이미지 위에 겹치는 헤더(배경 없음) */
  overlay?: boolean;
}

/** 간결한 상단 바: 뒤로 가기 · 제목(선택) · 우측 동작. 배경·테두리 없음. */
export function Header({ title, subtitle, right, leading, back = true, overlay }: Props) {
  const router = useRouter();
  const { c } = useTheme();
  const s = useStyles(styles);
  return (
    <View style={[s.row, overlay && s.overlay]}>
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="뒤로"
          hitSlop={6}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={s.back}
        >
          <ChevronLeft color={c.text} size={26} />
        </Pressable>
      ) : null}
      {leading}
      <View style={s.titles}>
        {title ? (
          <Text style={s.title} numberOfLines={1}>
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text style={s.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

const styles = (t: ReturnType<typeof useTheme>) => ({
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, paddingHorizontal: 6, minHeight: 52 },
  overlay: { position: 'absolute' as const, top: 0, left: 0, right: 0, zIndex: 5 },
  back: { width: touch, height: touch, alignItems: 'center' as const, justifyContent: 'center' as const },
  titles: { flex: 1, justifyContent: 'center' as const },
  title: { color: t.c.text, fontSize: fontSize.lead, fontWeight: fontWeight.semibold },
  subtitle: { color: t.c.textDim, fontSize: fontSize.caption + 1, marginTop: 1 },
});
