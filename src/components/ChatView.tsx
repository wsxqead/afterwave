import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AtSign, RefreshCw, Send, SlidersHorizontal, Square, User } from 'lucide-react-native';
import { type ChatMessage, type Character, type DialogueDebug } from '@/types';
import { displayNameEn, getCharacter } from '@/features/characters';
import { useChat } from '@/stores/chat';
import { useSettings, type ViewMode } from '@/stores/settings';
import { hasDialogueContent } from '@/engines/dialogue';
import { colors, radius, touch } from '@/theme/tokens';
import { characterTheme } from '@/theme/characterTheme';
import { formatClock } from '@/utils/time';
import { Avatar } from './Avatar';
import { CharacterArt } from './CharacterArt';
import { Header } from './Header';
import { Screen } from './Screen';

const EMPTY: ChatMessage[] = [];
const NO_TYPING: string[] = [];

/** 개인/단체 대화 공통 화면. 메신저·비주얼 모드는 동일한 메시지 상태를 공유한다. */
export function ChatView({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const conv = useChat((s) => s.conversations[conversationId]);
  const messages = useChat((s) => s.messages[conversationId]) ?? EMPTY;
  const typing = useChat((s) => s.typing[conversationId]) ?? NO_TYPING;
  const { send, stop, regenerate } = useChat.getState();
  const defaultMode = useSettings((s) => s.defaultMode);
  const [mode, setMode] = useState<ViewMode>(defaultMode);
  const [target, setTarget] = useState<string | null>(null);

  const participants = useMemo(
    () => (conv?.participantIds ?? []).map(getCharacter).filter((c): c is Character => !!c),
    [conv?.participantIds],
  );

  if (!conv) {
    return (
      <Screen>
        <Header title="대화방" />
        <Text style={styles.missing}>대화방을 찾을 수 없어요. 앱을 다시 시작하면 Mock 대화는 초기화됩니다.</Text>
      </Screen>
    );
  }

  const isGroup = conv.kind === 'group';
  const busy = typing.length > 0;
  const canRegenerate = !busy && messages.some((m) => m.role === 'character');
  const first = participants[0];
  const hasContent = participants.some((p) => hasDialogueContent(p.id));

  const toggle = (
    <View style={styles.seg}>
      {(['messenger', 'visual'] as const).map((m) => (
        <Pressable
          key={m}
          accessibilityRole="button"
          accessibilityState={{ selected: mode === m }}
          onPress={() => setMode(m)}
          style={[styles.segItem, mode === m && styles.segOn]}
        >
          <Text style={[styles.segText, mode === m && { color: '#14112E' }]}>{m === 'messenger' ? '메신저' : '비주얼'}</Text>
        </Pressable>
      ))}
    </View>
  );

  const headerRight = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {toggle}
      <Pressable
        accessibilityLabel={isGroup ? '단체방 설정' : '캐릭터 정보'}
        hitSlop={6}
        style={styles.iconBtn}
        onPress={() => (isGroup ? router.push(`/chats/${conv.id}/settings`) : first && router.push(`/characters/${first.id}`))}
      >
        {isGroup ? <SlidersHorizontal color={colors.text} size={20} /> : <User color={colors.text} size={20} />}
      </Pressable>
    </View>
  );

  const subtitle = isGroup ? `${participants.length}명 참여` : first ? displayNameEn(first) : undefined;

  return (
    <Screen tint={first ? characterTheme(first).background : undefined}>
      <Header title={conv.title} subtitle={subtitle} right={headerRight} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {mode === 'messenger' ? (
          <MessengerList
            messages={messages}
            typing={typing}
            isGroup={isGroup}
            hasContent={hasContent}
            canRegenerate={canRegenerate}
            onRegenerate={() => regenerate(conv.id)}
          />
        ) : (
          <VisualStage
            messages={messages}
            typing={typing}
            participants={participants}
            isGroup={isGroup}
            target={target}
            onTarget={setTarget}
            canRegenerate={canRegenerate}
            onRegenerate={() => regenerate(conv.id)}
          />
        )}
        {isGroup ? <TargetBar participants={participants} target={target} onChange={setTarget} /> : null}
        <Composer
          busy={busy}
          onSend={(t) => send(conv.id, t, isGroup ? target : null)}
          onStop={() => stop(conv.id)}
          placeholder={isGroup ? (target ? `${getCharacter(target)?.nameKo}에게 말하기` : '모두에게 말하기') : `${conv.title}에게 메시지`}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
}

/* ───────── 메신저 모드 ───────── */

function MessengerList({
  messages,
  typing,
  isGroup,
  hasContent,
  canRegenerate,
  onRegenerate,
}: {
  messages: ChatMessage[];
  typing: string[];
  isGroup: boolean;
  hasContent: boolean;
  canRegenerate: boolean;
  onRegenerate: () => void;
}) {
  const ref = useRef<FlatList<ChatMessage>>(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [messages.length, typing.length]);
  return (
    <FlatList
      ref={ref}
      data={messages}
      keyExtractor={(m) => m.id}
      contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={
        <Text style={styles.hint}>
          첫 메시지를 보내 보세요.{'\n'}
          {hasContent ? '이 대화의 캐릭터는 검수 전 초안 대화 패턴으로 응답합니다 (시험 적용).' : '현재는 Mock 응답만 돌아옵니다.'}
        </Text>
      }
      renderItem={({ item }) => <Bubble message={item} isGroup={isGroup} />}
      ListFooterComponent={
        <View style={{ gap: 10 }}>
          {typing.map((id) => {
            const ch = getCharacter(id);
            return ch ? <TypingRow key={id} character={ch} /> : null;
          })}
          {canRegenerate ? <RegenButton onPress={onRegenerate} /> : null}
        </View>
      }
    />
  );
}

function Bubble({ message, isGroup }: { message: ChatMessage; isGroup: boolean }) {
  const mine = message.role === 'user';
  const ch = message.characterId ? getCharacter(message.characterId) : undefined;
  if (mine) {
    return (
      <View style={{ alignItems: 'flex-end' }}>
        {isGroup && ch ? <Text style={styles.meta}>→ {ch.nameKo}</Text> : null}
        <View style={[styles.bubble, styles.mine]}>
          <Text style={[styles.bubbleText, { color: '#14112E' }]}>{message.text}</Text>
        </View>
        <Text style={styles.meta}>{formatClock(message.createdAt)}</Text>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', maxWidth: '88%' }}>
      {ch ? <Avatar character={ch} size={38} /> : null}
      <View style={{ flexShrink: 1 }}>
        {ch ? <Text style={styles.name}>{ch.nameKo}</Text> : null}
        <View style={[styles.bubble, styles.theirs]}>
          <Text style={styles.bubbleText}>{message.text}</Text>
        </View>
        <Text style={styles.meta}>
          {formatClock(message.createdAt)}
          <DevTag mock={message.mock} patternId={message.patternId} prefix=" · " />
        </Text>
        <DiagLine debug={message.debug} />
      </View>
    </View>
  );
}

/** 초안 패턴·Mock 응답 표시는 개발자 진단 모드에서만 보인다. 일반 화면의 안내는 빈 대화방 문구가 맡는다. */
function DevTag({ mock, patternId, prefix }: { mock: boolean; patternId?: string; prefix: string }) {
  const on = useSettings((s) => s.devDiagnostics);
  if (!on) return null;
  return <>{mock ? `${prefix}Mock 응답` : patternId ? `${prefix}초안 패턴` : ''}</>;
}
function DevTagLine({ mock, patternId }: { mock: boolean; patternId?: string }) {
  const on = useSettings((s) => s.devDiagnostics);
  if (!on) return null;
  return <Text style={styles.meta}>{mock ? 'Mock 응답 · 원작 재현 아님' : patternId ? '초안 패턴 · 검수 전' : ''}</Text>;
}

/** 개발 진단: 설정 > 대화 환경 > 개발자 진단 표시를 켠 경우에만 보인다 (기본 꺼짐) */
function DiagLine({ debug }: { debug?: DialogueDebug }) {
  const on = useSettings((s) => s.devDiagnostics);
  if (!on || !debug) return null;
  const text = `${debug.matchFailed ? 'MISS' : 'HIT'} ${debug.patternId ?? '-'} · ${debug.intent ?? '-'} · ${debug.score.toFixed(2)}/${debug.threshold} · ${debug.responseId ?? '-'} · ${debug.emotion} · ${debug.reason} · 문맥 ${debug.usedContext ? '사용' : '없음'}${debug.focus ? ` · 기준 절「${debug.focus}」` : ''}`;
  return (
    <Text accessibilityLabel="진단 정보" style={{ color: colors.textFaint, fontSize: 10, marginTop: 2 }}>
      {text}
    </Text>
  );
}

function TypingRow({ character }: { character: Character }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <Avatar character={character} size={38} />
      <View style={[styles.bubble, styles.theirs]}>
        <Dots />
      </View>
    </View>
  );
}

function Dots() {
  const [n, setN] = useState(1);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x % 3) + 1), 350);
    return () => clearInterval(t);
  }, []);
  return (
    <Text accessibilityLabel="입력 중" style={{ color: colors.textDim, fontSize: 18, letterSpacing: 2, minWidth: 36 }}>
      {'•'.repeat(n)}
    </Text>
  );
}

function RegenButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.regen}>
      <RefreshCw color={colors.textDim} size={14} />
      <Text style={{ color: colors.textDim, fontSize: 12 }}>응답 다시 생성</Text>
    </Pressable>
  );
}

/* ───────── 비주얼 모드 ───────── */

interface VisualProps {
  messages: ChatMessage[];
  typing: string[];
  participants: Character[];
  isGroup: boolean;
  target: string | null;
  onTarget: (id: string | null) => void;
  canRegenerate: boolean;
  onRegenerate: () => void;
}

function VisualStage({ messages, typing, participants, isGroup, onTarget, canRegenerate, onRegenerate }: VisualProps) {
  // 창이 아니라 이 영역의 크기로 가로/세로 레이아웃을 정한다 (웹에서 모바일 폭 프레임 안에서도 올바르게 동작)
  const [size, setSize] = useState({ w: 0, h: 0 });
  const landscape = size.w > size.h;
  const lastChar = [...messages].reverse().find((m) => m.role === 'character');
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const speakerId = typing[typing.length - 1] ?? lastChar?.characterId ?? participants[0]?.id;
  const speaker = (speakerId ? getCharacter(speakerId) : undefined) ?? participants[0];
  const isTyping = typing.length > 0;
  const showLine = lastChar && (!lastUser || lastChar.createdAt >= lastUser.createdAt || !isTyping);

  if (!speaker) return null;
  const th = characterTheme(speaker);

  const stage = (
    <View
      style={{
        flex: landscape ? 1 : 3,
        margin: 12,
        borderRadius: radius.lg,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: th.accent + '55',
      }}
    >
      <CharacterArt character={speaker} emotion={lastChar?.characterId === speaker.id ? lastChar.emotion : undefined} style={{ flex: 1 }} />
      {isGroup ? (
        <View style={styles.strip}>
          {participants.map((p) => (
            <Pressable
              key={p.id}
              accessibilityLabel={`${p.nameKo} 지목`}
              hitSlop={4}
              onPress={() => onTarget(p.id)}
              style={{ opacity: p.id === speaker.id ? 1 : 0.55 }}
            >
              <Avatar character={p} size={34} ring={p.id === speaker.id} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );

  const dialogue = (
    <View style={{ flex: landscape ? 1 : undefined, margin: 12, marginTop: landscape ? 12 : 0 }}>
      <ScrollView
        style={[styles.dialogue, { borderColor: th.accent + '66', maxHeight: landscape ? undefined : 190 }]}
        contentContainerStyle={{ gap: 6 }}
      >
        {lastUser ? (
          <Text style={styles.userLine} numberOfLines={2}>
            나: {lastUser.text}
          </Text>
        ) : null}
        <Text style={[styles.name, { color: th.accent, marginBottom: 0 }]}>{speaker.nameKo}</Text>
        {isTyping ? (
          <Dots />
        ) : showLine && lastChar ? (
          <>
            <Text style={styles.dialogueText}>{lastChar.text}</Text>
            <DevTagLine mock={lastChar.mock} patternId={lastChar.patternId} />
            <DiagLine debug={lastChar.debug} />
          </>
        ) : (
          <Text style={styles.hint}>메시지를 보내면 이곳에 대사가 표시됩니다.</Text>
        )}
      </ScrollView>
      {canRegenerate ? (
        <View style={{ alignItems: 'flex-end', marginTop: 6 }}>
          <RegenButton onPress={onRegenerate} />
        </View>
      ) : null}
    </View>
  );

  return (
    <View
      style={{ flex: 1, flexDirection: landscape ? 'row' : 'column' }}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      {stage}
      {dialogue}
    </View>
  );
}

/* ───────── 단체: 지목 / 입력 ───────── */

function TargetBar({
  participants,
  target,
  onChange,
}: {
  participants: Character[];
  target: string | null;
  onChange: (id: string | null) => void;
}) {
  return (
    <View style={{ height: 52 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 12, gap: 8, alignItems: 'center' }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: target === null }}
          onPress={() => onChange(null)}
          style={[styles.chip, target === null && styles.chipOn]}
        >
          <Text style={[styles.chipText, target === null && { color: '#14112E' }]}>전체</Text>
        </Pressable>
        {participants.map((p) => {
          const on = target === p.id;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`${p.nameKo} 지목`}
              accessibilityState={{ selected: on }}
              onPress={() => onChange(on ? null : p.id)}
              style={[styles.chip, on && styles.chipOn]}
            >
              <AtSign size={13} color={on ? '#14112E' : colors.textDim} />
              <Text style={[styles.chipText, on && { color: '#14112E' }]}>{p.nameKo}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Composer({
  busy,
  onSend,
  onStop,
  placeholder,
}: {
  busy: boolean;
  onSend: (t: string) => void;
  onStop: () => void;
  placeholder: string;
}) {
  const [text, setText] = useState('');
  const canSend = text.trim().length > 0;
  const submit = () => {
    if (!canSend) return;
    onSend(text);
    setText('');
  };
  return (
    <View style={styles.composer}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        multiline
        style={styles.input}
        accessibilityLabel="메시지 입력"
      />
      {busy ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="응답 중단"
          onPress={onStop}
          style={[styles.sendBtn, { backgroundColor: colors.danger }]}
        >
          <Square size={18} color="#2B0F16" fill="#2B0F16" />
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="전송"
          disabled={!canSend}
          onPress={submit}
          style={[styles.sendBtn, { opacity: canSend ? 1 : 0.4 }]}
        >
          <Send size={20} color="#14112E" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  missing: { color: colors.textDim, padding: 24, lineHeight: 22 },
  hint: { color: colors.textFaint, textAlign: 'center', lineHeight: 22, marginTop: 40 },
  seg: { flexDirection: 'row', backgroundColor: colors.surfaceStrong, borderRadius: radius.pill, padding: 3 },
  segItem: { paddingHorizontal: 10, minHeight: 34, justifyContent: 'center', borderRadius: radius.pill },
  segOn: { backgroundColor: colors.lavender },
  segText: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  iconBtn: { width: 40, height: touch, alignItems: 'center', justifyContent: 'center' },
  bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, maxWidth: '100%' },
  mine: { backgroundColor: colors.lavender, borderBottomRightRadius: 6, maxWidth: '85%' },
  theirs: { backgroundColor: colors.surfaceStrong, borderTopLeftRadius: 6, borderWidth: 1, borderColor: colors.border },
  bubbleText: { color: colors.text, fontSize: 15, lineHeight: 22 },
  meta: { color: colors.textFaint, fontSize: 11, marginTop: 3 },
  name: { color: colors.textDim, fontSize: 12, fontWeight: '700', marginBottom: 3 },
  regen: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  strip: { position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  dialogue: { backgroundColor: 'rgba(10,12,32,0.78)', borderWidth: 1, borderRadius: radius.lg, padding: 16 },
  dialogueText: { color: colors.text, fontSize: 16, lineHeight: 26 },
  userLine: { color: colors.textFaint, fontSize: 12 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.lavender, borderColor: colors.lavender },
  chipText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: 'rgba(8,9,26,0.9)',
  },
  input: {
    flex: 1,
    minHeight: touch,
    maxHeight: 120,
    backgroundColor: colors.surface,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 13,
    paddingBottom: 13,
    color: colors.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendBtn: {
    width: touch,
    height: touch,
    borderRadius: touch / 2,
    backgroundColor: colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
