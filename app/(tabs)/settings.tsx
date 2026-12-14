import { ScrollView, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Brain, Database, Info, SlidersHorizontal, User } from 'lucide-react-native';
import { Screen } from '@/components/Screen';
import { ListRow } from '@/components/ListRow';
import { colors, type as t } from '@/theme/tokens';

const ITEMS: { href: Href; title: string; sub: string; Icon: typeof User }[] = [
  { href: '/profile', title: '사용자 프로필', sub: '대화에서 불릴 이름', Icon: User },
  { href: '/memories', title: '기억 관리', sub: '미구현 (Phase 5)', Icon: Brain },
  { href: '/settings/chat', title: '대화 환경', sub: '기본 대화 화면 모드', Icon: SlidersHorizontal },
  { href: '/settings/data', title: '데이터 관리', sub: '대화 초기화', Icon: Database },
  { href: '/settings/about', title: '앱 정보', sub: 'v0.0.1', Icon: Info },
];

export default function Settings() {
  const router = useRouter();
  return (
    <Screen bottomInset={false}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}>
        <View style={{ marginBottom: 8 }}>
          <Text style={t.title}>설정</Text>
        </View>
        {ITEMS.map(({ href, title, sub, Icon }) => (
          <ListRow
            key={title}
            title={title}
            subtitle={sub}
            icon={<Icon size={18} color={colors.lavender} />}
            onPress={() => router.push(href)}
          />
        ))}
      </ScrollView>
    </Screen>
  );
}
