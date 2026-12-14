import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { Screen } from '@/components/Screen';
import { ConversationRow } from '@/components/ConversationRow';
import { Button } from '@/components/Button';
import { useChat } from '@/stores/chat';
import { colors, radius, type as t } from '@/theme/tokens';

const FILTERS = [
  ['all', '전체'],
  ['direct', '개인'],
  ['group', '단체'],
] as const;

export default function Chats() {
  const router = useRouter();
  const conversations = useChat((s) => s.conversations);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const list = Object.values(conversations)
    .filter((c) => filter === 'all' || c.kind === filter)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <Screen bottomInset={false}>
      <View style={styles.head}>
        <Text style={t.title}>대화</Text>
        <Button label="새 단체방" icon={<Plus size={16} color="#14112E" />} onPress={() => router.push('/groups/create')} />
      </View>
      <View style={styles.filters}>
        {FILTERS.map(([k, label]) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === k }}
            onPress={() => setFilter(k)}
            style={[styles.chip, filter === k && styles.chipOn]}
          >
            <Text style={{ color: filter === k ? '#14112E' : colors.textDim, fontWeight: '600', fontSize: 13 }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        data={list}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
        renderItem={({ item }) => <ConversationRow conversation={item} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>
              {filter === 'group' ? '단체방이 없어요' : filter === 'direct' ? '개인 대화가 없어요' : '아직 대화가 없어요'}
            </Text>
            <Text style={[t.dim, { textAlign: 'center' }]}>캐릭터 탭에서 개인 대화를 시작하거나{'\n'}새 단체방을 만들어 보세요.</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Button variant="ghost" label="캐릭터 보기" onPress={() => router.push('/characters')} />
            </View>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 14 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.lavender, borderColor: colors.lavender },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 60 },
});
