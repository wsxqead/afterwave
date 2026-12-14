import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Users } from 'lucide-react-native';
import { type Conversation } from '@/types';
import { getCharacter } from '@/features/characters';
import { useChat } from '@/stores/chat';
import { formatRelative } from '@/utils/time';
import { fontSize, fontWeight } from '@/theme/tokens';
import { useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';
import { Avatar } from './Avatar';

/** 일반 메신저의 대화 목록 행: 프로필 · 이름 · 최근 메시지 · 시간. 카드·테두리 없음. */
export function ConversationRow({ conversation: c }: { conversation: Conversation }) {
  const router = useRouter();
  const { c: col } = useTheme();
  const s = useStyles(styles);
  const last = useChat((st) => st.messages[c.id]?.at(-1));
  const first = getCharacter(c.participantIds[0] ?? '');
  const speaker = last ? (last.role === 'user' ? '나' : (getCharacter(last.characterId ?? '')?.nameKo ?? '')) : '';
  const preview = last ? (c.kind === 'group' && speaker ? `${speaker}: ${last.text}` : last.role === 'user' && speaker ? `나: ${last.text}` : last.text) : '아직 메시지가 없어요';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${c.title} 대화방`}
      onPress={() => router.push(`/chats/${c.id}`)}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: col.surfaceMuted }]}
    >
      {c.kind === 'direct' && first ? (
        <Avatar character={first} size={50} />
      ) : (
        <View style={s.group}>
          <Users size={22} color={col.textDim} />
        </View>
      )}
      <View style={{ flex: 1, gap: 3 }}>
        <View style={s.top}>
          <Text style={s.title} numberOfLines={1}>
            {c.title}
          </Text>
          {c.kind === 'group' ? <Text style={s.count}>{c.participantIds.length}</Text> : null}
        </View>
        <Text style={[s.preview, !last && { color: col.textFaint }]} numberOfLines={1}>
          {preview}
        </Text>
      </View>
      <Text style={s.time}>{last ? formatRelative(last.createdAt) : formatRelative(c.updatedAt)}</Text>
    </Pressable>
  );
}

const styles = (t: Theme) => ({
  row: { minHeight: 70, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  group: { width: 50, height: 50, borderRadius: 25, backgroundColor: t.c.surfaceMuted, alignItems: 'center' as const, justifyContent: 'center' as const },
  top: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  title: { color: t.c.text, fontSize: fontSize.lead, fontWeight: fontWeight.semibold, flexShrink: 1 },
  count: { color: t.c.textFaint, fontSize: fontSize.small - 1 },
  preview: { color: t.c.textDim, fontSize: fontSize.small + 1 },
  time: { color: t.c.textFaint, fontSize: fontSize.caption, alignSelf: 'flex-start' as const, marginTop: 6 },
});
