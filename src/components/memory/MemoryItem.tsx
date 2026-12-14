import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { getCharacter } from '@/features/characters';
import { display } from '@/engines/dialogue/memoryLayer';
import { KIND_LABEL, type Memory } from '@/memory/types';
import { useChat } from '@/stores/chat';
import { Button } from '@/components/Button';
import { ListRow } from '@/components/ListRow';
import { fontSize, koWrap } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const SOURCE_LABEL = { auto: '대화에서 자동 저장', request: '"기억해 줘" 요청', manual: '직접 입력' } as const;

export const scopeLabel = (m: Memory): string => {
  if (m.scope === 'user') return '모든 캐릭터';
  if (m.scope === 'character') return `${getCharacter(m.characterId ?? '')?.nameKo ?? '캐릭터'} 전용`;
  return '단체방 전용';
};

const fmt = (ms: number) => new Date(ms).toLocaleString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** 기억 한 줄. 누르면 출처·범위·수정 이력과 수정/삭제 버튼이 펼쳐진다. */
export function MemoryItem({ memory: m, open, onToggle, onEdit, onDelete }: { memory: Memory; open: boolean; onToggle: () => void; onEdit: () => void; onDelete: () => void }) {
  const { c } = useTheme();
  const router = useRouter();
  const sourceMessage = useChat((s) => (m.sourceConversationId && m.sourceMessageId ? s.messages[m.sourceConversationId]?.find((x) => x.id === m.sourceMessageId) : undefined));
  return (
    <View>
      <ListRow title={display(m)} subtitle={`${KIND_LABEL[m.kind]} · ${scopeLabel(m)}${m.past ? ' · 예전 취향' : ''}`} onPress={onToggle} accessibilityRole="button" />
      {open ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 6 }}>
          <Text style={{ color: c.textDim, fontSize: fontSize.small, ...koWrap }}>
            출처: {SOURCE_LABEL[m.source]}
            {m.edited ? ' · 직접 수정함' : ''}
          </Text>
          <Text style={{ color: c.textDim, fontSize: fontSize.small }}>
            만든 때 {fmt(m.createdAt)}
            {m.updatedAt !== m.createdAt ? ` · 바뀐 때 ${fmt(m.updatedAt)}` : ''}
          </Text>
          {m.previousValue ? <Text style={{ color: c.textDim, fontSize: fontSize.small }}>이전 값: {m.previousValue}</Text> : null}
          {m.source === 'auto' ? <Text style={{ color: c.textDim, fontSize: fontSize.small }}>확신도 {Math.round(m.confidence * 100)}%</Text> : null}
          {sourceMessage ? (
            <Text style={{ color: c.text, fontSize: fontSize.small, ...koWrap }}>원본 대화: “{sourceMessage.text.slice(0, 80)}”</Text>
          ) : m.sourceDeleted ? (
            <Text style={{ color: c.textFaint, fontSize: fontSize.small }}>원본 대화가 삭제되어 기억만 남아 있어요.</Text>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            {sourceMessage && m.sourceConversationId ? <Button label="원본 대화 열기" variant="ghost" compact onPress={() => router.push(`/chats/${m.sourceConversationId}`)} /> : null}
            <Button label="수정" variant="secondary" compact onPress={onEdit} />
            <Button label="삭제" variant="danger" compact onPress={onDelete} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
