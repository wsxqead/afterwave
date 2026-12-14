import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getCharacter } from '@/features/characters';
import { SubScreen } from '@/components/SubScreen';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { GlassCard } from '@/components/GlassCard';
import { Notice } from '@/components/Notice';
import { useChat } from '@/stores/chat';
import { colors, radius, touch, type as t } from '@/theme/tokens';

export default function GroupSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const conv = useChat((s) => s.conversations[id ?? '']);
  const [title, setTitle] = useState(conv?.title ?? '');
  if (!conv)
    return (
      <SubScreen title="단체방 설정">
        <Text style={{ color: colors.textDim }}>대화방을 찾을 수 없어요.</Text>
      </SubScreen>
    );

  return (
    <SubScreen title="단체방 설정">
      <GlassCard style={{ gap: 10 }}>
        <Text style={t.h2}>이름</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          maxLength={24}
          style={{
            minHeight: touch,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            paddingHorizontal: 14,
            color: colors.text,
            borderWidth: 1,
            borderColor: colors.border,
          }}
          accessibilityLabel="단체방 이름"
        />
        <Button
          label="이름 저장"
          variant="ghost"
          disabled={!title.trim() || title === conv.title}
          onPress={() => useChat.getState().renameGroup(conv.id, title.trim())}
        />
      </GlassCard>
      <GlassCard style={{ gap: 12 }}>
        <Text style={t.h2}>참여 캐릭터 ({conv.participantIds.length})</Text>
        {conv.participantIds.map((pid) => {
          const c = getCharacter(pid);
          return c ? (
            <View key={pid} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar character={c} size={40} />
              <Text style={{ color: colors.text }}>{c.nameKo}</Text>
            </View>
          ) : null;
        })}
      </GlassCard>
      <Notice>
        참여자 추가/제거와 자동 발언자 결정은 아직 지원하지 않습니다. 단체 대화의 응답은 Mock이며, 지목하지 않으면 앞선 최대 3명이 순서대로
        답합니다.
      </Notice>
      <Button
        variant="danger"
        label="단체방 삭제"
        onPress={() => {
          useChat.getState().deleteConversation(conv.id);
          router.replace('/chats');
        }}
      />
    </SubScreen>
  );
}
