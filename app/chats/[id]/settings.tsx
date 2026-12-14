import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getCharacter } from '@/features/characters';
import { SubScreen } from '@/components/SubScreen';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { Notice } from '@/components/Notice';
import { useChat } from '@/stores/chat';
import { deleteConversationNow } from '@/storage';
import { confirmDestructive } from '@/utils/confirm';
import { fontSize, touch } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function GroupSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { c } = useTheme();
  const conv = useChat((s) => s.conversations[id ?? '']);
  const [title, setTitle] = useState(conv?.title ?? '');
  const [error, setError] = useState<string | null>(null);
  if (!conv)
    return (
      <SubScreen title="단체방 설정">
        <Text style={{ color: c.textDim }}>대화방을 찾을 수 없어요.</Text>
      </SubScreen>
    );

  return (
    <SubScreen title="단체방 설정">
      <View style={{ gap: 10 }}>
        <Section title="이름">
          <View style={{ paddingHorizontal: 16 }}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              maxLength={24}
              placeholderTextColor={c.textFaint}
              style={{ minHeight: touch + 4, color: c.text, fontSize: fontSize.body, ...({ outlineStyle: 'none' } as object) }}
              accessibilityLabel="단체방 이름"
            />
          </View>
        </Section>
        <Button label="이름 저장" variant="secondary" compact disabled={!title.trim() || title === conv.title} onPress={() => useChat.getState().renameGroup(conv.id, title.trim())} />
      </View>
      <Section title={`참여 캐릭터 · ${conv.participantIds.length}`}>
        {conv.participantIds.map((pid) => {
          const ch = getCharacter(pid);
          return ch ? (
            <View key={pid} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 8 }}>
              <Avatar character={ch} size={38} />
              <Text style={{ color: c.text, fontSize: fontSize.body }}>{ch.nameKo}</Text>
            </View>
          ) : null;
        })}
      </Section>
      <Notice>참여자 추가·제거와 자동 발언자 결정은 아직 지원하지 않아요. 지목하지 않으면 앞선 최대 3명이 순서대로 답해요.</Notice>
      {error ? <Notice title="삭제하지 못했어요">{error}</Notice> : null}
      <Button
        variant="danger"
        label="단체방 삭제"
        block
        onPress={() =>
          confirmDestructive('단체방을 삭제할까요?', '대화방과 모든 메시지가 삭제되며 되돌릴 수 없어요.', '삭제', () => {
            deleteConversationNow(conv.id).then(
              () => router.replace('/chats'),
              (e) => setError(e instanceof Error ? e.message : String(e)),
            );
          })
        }
      />
    </SubScreen>
  );
}
