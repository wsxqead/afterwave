import { ScrollView, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Brain, Database, Info, Palette, SlidersHorizontal, User, Wrench } from 'lucide-react-native';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { useSettings } from '@/stores/settings';
import { useMemories } from '@/stores/memory';
import { THEME_MODE_LABEL } from '@/theme/modes';
import { fontSize, fontWeight } from '@/theme/tokens';
import { useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';


/** 설정: 모바일 설정 목록. 개발자 항목은 일반 설정과 구분된 별도 묶음에 둔다. */
export default function Settings() {
  const router = useRouter();
  const { c } = useTheme();
  const s = useStyles(styles);
  const themeMode = useSettings((st) => st.themeMode);
  const nickname = useSettings((st) => st.nickname);
  const memCount = useMemories((st) => st.memories.length);
  const go = (href: Href) => () => router.push(href);
  const icon = (I: typeof User) => <I size={20} color={c.textDim} />;
  return (
    <Screen bottomInset={false}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View style={s.head}>
          <Text style={s.title}>설정</Text>
        </View>
        <View style={{ gap: 22 }}>
          <Section>
            <ListRow icon={icon(User)} title="사용자 프로필" value={nickname} onPress={go('/profile')} />
          </Section>
          <Section title="화면">
            <ListRow icon={icon(Palette)} title="디자인" value={THEME_MODE_LABEL[themeMode]} onPress={go('/settings/appearance')} />
            <ListRow icon={icon(SlidersHorizontal)} title="대화 환경" onPress={go('/settings/chat')} />
          </Section>
          <Section title="데이터">
            <ListRow icon={icon(Brain)} title="기억 관리" subtitle="저장된 기억과 로어북" value={`${memCount}개`} onPress={go('/memories')} />
            <ListRow icon={icon(Database)} title="데이터 관리" onPress={go('/settings/data')} />
          </Section>
          <Section>
            <ListRow icon={icon(Info)} title="앱 정보" onPress={go('/settings/about')} />
          </Section>
          {__DEV__ ? (
            <Section title="개발자" footer="개발 서버에서만 보이는 항목이에요.">
              <ListRow icon={icon(Wrench)} title="개발자 도구" subtitle="매칭 진단 표시" onPress={go('/settings/developer')} />
            </Section>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = (t: Theme) => ({
  head: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14, minHeight: 52, justifyContent: 'center' as const },
  title: { color: t.c.text, fontSize: fontSize.title, fontWeight: fontWeight.semibold },
});
