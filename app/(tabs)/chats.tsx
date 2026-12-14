import { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { Screen } from '@/components/Screen';
import { ConversationRow } from '@/components/ConversationRow';
import { Button } from '@/components/Button';
import { useChat } from '@/stores/chat';
import { fontSize, fontWeight } from '@/theme/tokens';
import { useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';

const FILTERS = [
  ['all', '전체'],
  ['direct', '개인'],
  ['group', '단체'],
] as const;

/** 대화 목록: 일반 메신저의 대화 목록처럼 행 단위로 표시한다. */
export default function Chats() {
  const router = useRouter();
  const { c } = useTheme();
  const s = useStyles(styles);
  const conversations = useChat((st) => st.conversations);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const list = Object.values(conversations)
    .filter((cv) => filter === 'all' || cv.kind === filter)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <Screen bottomInset={false}>
      <View style={s.head}>
        <Text style={s.title}>대화</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="새 단체방" hitSlop={8} onPress={() => router.push('/groups/create')} style={s.add}>
          <Plus size={18} color={c.text} />
          <Text style={s.addText}>단체방</Text>
        </Pressable>
      </View>
      <View style={s.filters}>
        {FILTERS.map(([k, label]) => (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={`${label} 대화`} accessibilityState={{ selected: filter === k }} onPress={() => setFilter(k)} style={s.tab}>
            <Text style={[s.tabText, filter === k && { color: c.text, fontWeight: fontWeight.semibold }]}>{label}</Text>
            <View style={[s.underline, filter === k && { backgroundColor: c.text }]} />
          </Pressable>
        ))}
      </View>
      <FlatList
        data={list}
        keyExtractor={(cv) => cv.id}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 16 }}
        renderItem={({ item }) => <ConversationRow conversation={item} />}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyTitle}>{filter === 'group' ? '단체방이 없어요' : filter === 'direct' ? '개인 대화가 없어요' : '아직 대화가 없어요'}</Text>
            <Text style={s.emptyText}>캐릭터 탭에서 대화를 시작하거나{'\n'}새 단체방을 만들어 보세요.</Text>
            <View style={{ marginTop: 10 }}>
              <Button variant="secondary" label="캐릭터 보기" compact onPress={() => router.push('/characters')} />
            </View>
          </View>
        }
      />
    </Screen>
  );
}

const styles = (t: Theme) => ({
  head: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingHorizontal: 20, paddingTop: 10, minHeight: 52 },
  title: { color: t.c.text, fontSize: fontSize.title, fontWeight: fontWeight.semibold },
  add: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, minHeight: 40 },
  addText: { color: t.c.text, fontSize: fontSize.small + 1, fontWeight: fontWeight.medium },
  filters: { flexDirection: 'row' as const, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: t.c.divider, marginTop: 4 },
  tab: { paddingHorizontal: 10, minHeight: 42, justifyContent: 'center' as const, alignItems: 'center' as const },
  tabText: { color: t.c.textFaint, fontSize: fontSize.small + 1, paddingTop: 8 },
  underline: { height: 2, alignSelf: 'stretch' as const, marginTop: 8, backgroundColor: 'transparent', borderRadius: 1 },
  empty: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, paddingVertical: 60, gap: 4 },
  emptyTitle: { color: t.c.text, fontSize: fontSize.lead, fontWeight: fontWeight.semibold },
  emptyText: { color: t.c.textDim, fontSize: fontSize.small, textAlign: 'center' as const, lineHeight: 19 },
});
