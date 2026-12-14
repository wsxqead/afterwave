import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Users } from 'lucide-react-native';
import { type Conversation } from '@/types';
import { getCharacter } from '@/features/characters';
import { useChat } from '@/stores/chat';
import { formatRelative } from '@/utils/time';
import { colors, radius, touch } from '@/theme/tokens';
import { Avatar } from './Avatar';

export function ConversationRow({ conversation: c }: { conversation: Conversation }) {
  const router = useRouter();
  const last = useChat((s) => s.messages[c.id]?.at(-1));
  const first = getCharacter(c.participantIds[0] ?? '');
  const preview = last
    ? `${last.role === 'user' ? '나' : (getCharacter(last.characterId ?? '')?.nameKo ?? '')}: ${last.text}`
    : '아직 메시지가 없어요';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${c.title} 대화방`}
      onPress={() => router.push(`/chats/${c.id}`)}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.8 : 1 }]}
    >
      {c.kind === 'direct' && first ? (
        <Avatar character={first} size={48} />
      ) : (
        <View style={styles.group}>
          <Users size={22} color={colors.lavender} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <View style={styles.top}>
          <Text style={styles.title} numberOfLines={1}>
            {c.title}
          </Text>
          {c.kind === 'group' ? <Text style={styles.badge}>단체 {c.participantIds.length}</Text> : null}
        </View>
        <Text style={styles.preview} numberOfLines={1}>
          {preview}
        </Text>
      </View>
      <Text style={styles.time}>{formatRelative(c.updatedAt)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touch + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  group: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surfaceStrong, alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  badge: { color: colors.lavender, fontSize: 10, fontWeight: '700' },
  preview: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  time: { color: colors.textFaint, fontSize: 11 },
});
