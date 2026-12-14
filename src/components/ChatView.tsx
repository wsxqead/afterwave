import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SlidersHorizontal, User } from 'lucide-react-native';
import { type Character } from '@/types';
import { getCharacter } from '@/features/characters';
import { useChat } from '@/stores/chat';
import { useSettings, type ViewMode } from '@/stores/settings';
import { hasDialogueContent } from '@/engines/dialogue';
import { useBoxSize } from '@/utils/useBoxSize';
import { useCharacterTheme, useTheme } from '@/theme/ThemeProvider';
import { Avatar } from './Avatar';
import { Header } from './Header';
import { Screen } from './Screen';
import { Segmented } from './Segmented';
import { Composer } from './chat/Composer';
import { HistorySheet } from './chat/HistorySheet';
import { Messenger } from './chat/Messenger';
import { TargetBar } from './chat/TargetBar';
import { VisualScene, pickSpeaker } from './chat/VisualScene';

const EMPTY: never[] = [];
const NO_TYPING: string[] = [];
const MODES = [
  ['messenger', '메신저'],
  ['visual', '비주얼'],
] as const;

/** 개인/단체 대화 공통 화면. 메신저·비주얼 모드는 동일한 메시지 상태를 공유한다. */
export function ChatView({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const { c } = useTheme();
  const conv = useChat((s) => s.conversations[conversationId]);
  const messages = useChat((s) => s.messages[conversationId]) ?? EMPTY;
  const typing = useChat((s) => s.typing[conversationId]) ?? NO_TYPING;
  const { send, stop, regenerate } = useChat.getState();
  const defaultMode = useSettings((s) => s.defaultMode);
  // 대화방별로 저장된 모드가 있으면 그것을, 없으면 앱 기본 모드를 쓴다. 바꾸면 이 대화방에 저장된다.
  const mode: ViewMode = conv?.settings?.viewMode ?? defaultMode;
  const setMode = (m: ViewMode) => useChat.getState().setConversationViewMode(conversationId, m);
  const [target, setTarget] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const [box, onLayout] = useBoxSize();

  const participants = useMemo(() => (conv?.participantIds ?? []).map(getCharacter).filter((ch): ch is Character => !!ch), [conv?.participantIds]);
  const first = participants[0];
  const isGroup = conv?.kind === 'group';
  const speaker = pickSpeaker(messages, typing, participants);
  // 개인 대화는 그 캐릭터, 단체 비주얼은 현재 발화자의 색을 쓴다
  const th = useCharacterTheme(mode === 'visual' && isGroup ? speaker : first);

  if (!conv) {
    return (
      <Screen>
        <Header title="대화방" />
        <Text style={{ color: c.textDim, padding: 24, lineHeight: 22 }}>대화방을 찾을 수 없어요. 삭제됐거나 아직 만들어지지 않은 대화방이에요.</Text>
      </Screen>
    );
  }

  const busy = typing.length > 0;
  const canRegenerate = !busy && messages.some((m) => m.role === 'character');
  const hasContent = participants.some((p) => hasDialogueContent(p.id));
  const landscape = box.w > box.h * 1.1 && box.w > 560;
  const visual = mode === 'visual';

  const headerRight = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Segmented options={MODES} value={mode} onChange={setMode} compact />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isGroup ? '단체방 설정' : '캐릭터 정보'}
        hitSlop={6}
        style={{ width: 34, height: 44, alignItems: 'center', justifyContent: 'center' }}
        onPress={() => (isGroup ? router.push(`/chats/${conv.id}/settings`) : first && router.push(`/characters/${first.id}`))}
      >
        {isGroup ? <SlidersHorizontal color={c.text} size={20} /> : <User color={c.text} size={20} />}
      </Pressable>
    </View>
  );

  const title = isGroup ? conv.title : (first?.nameKo ?? conv.title);
  const subtitle = isGroup ? `${participants.length}명` : undefined;
  const leading = !isGroup && first ? <Avatar character={first} size={30} /> : undefined;

  const targetBar = isGroup ? <TargetBar participants={participants} target={target} onChange={setTarget} /> : null;
  const composer = (
    <Composer
      busy={busy}
      onSend={(t) => send(conv.id, t, isGroup ? target : null)}
      onStop={() => stop(conv.id)}
      placeholder={isGroup ? (target ? `${getCharacter(target)?.nameKo}에게 말하기` : '모두에게 말하기') : `${first?.nameKo ?? ''}에게 메시지`}
      fill={isGroup ? undefined : { fill: th.fill, onFill: th.onFill }}
    />
  );

  return (
    <Screen background={visual ? th.background : undefined}>
      <Header title={title} subtitle={subtitle} leading={leading} right={headerRight} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" onLayout={onLayout}>
        {visual ? (
          <VisualScene
            messages={messages}
            typing={typing}
            participants={participants}
            isGroup={isGroup}
            target={target}
            onTarget={setTarget}
            canRegenerate={canRegenerate}
            onRegenerate={() => regenerate(conv.id)}
            onHistory={() => setHistory(true)}
            targetBar={targetBar}
            composer={composer}
            landscape={landscape}
          />
        ) : (
          <>
            <Messenger
              messages={messages}
              typing={typing}
              isGroup={isGroup}
              participants={participants}
              hasContent={hasContent}
              canRegenerate={canRegenerate}
              onRegenerate={() => regenerate(conv.id)}
            />
            {targetBar}
            {composer}
          </>
        )}
      </KeyboardAvoidingView>
      <HistorySheet visible={history} onClose={() => setHistory(false)} messages={messages} isGroup={isGroup} participants={participants} />
    </Screen>
  );
}

