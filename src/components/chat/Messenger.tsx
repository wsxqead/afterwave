import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import type { ChatMessage, Character } from '@/types';
import { getCharacter } from '@/features/characters';
import { formatClock } from '@/utils/time';
import { fontSize, fontWeight, koWrap } from '@/theme/tokens';
import { useCharacterTheme, useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';
import { Avatar } from '../Avatar';
import { Dots, DiagLine, DevTag, RegenLink } from './shared';

const AVATAR = 34;
/** 한 번에 그리는 최근 메시지 수. 오래 쓴 대화방(수천 개)에서도 열자마자 최신 메시지가 보이도록 나머지는 "이전 대화 더 보기"로 불러온다. */
export const MESSAGE_WINDOW = 200;

interface Row {
  message: ChatMessage;
  /** 같은 발화자의 연속 묶음에서 첫 메시지(프로필·이름 표시) */
  first: boolean;
  /** 묶음의 마지막 메시지(시간 표시) */
  last: boolean;
}

/** 같은 발화자의 연속 메시지를 묶는다: 프로필·이름은 첫 메시지에만, 시간은 마지막 메시지에만 표시 */
export function toRows(messages: ChatMessage[]): Row[] {
  const key = (m: ChatMessage) => (m.role === 'user' ? 'me' : (m.characterId ?? '?'));
  return messages.map((m, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    return {
      message: m,
      first: !prev || key(prev) !== key(m) || m.createdAt - prev.createdAt > 5 * 60 * 1000,
      last: !next || key(next) !== key(m) || next.createdAt - m.createdAt > 5 * 60 * 1000,
    };
  });
}

interface Props {
  messages: ChatMessage[];
  typing: string[];
  isGroup: boolean;
  participants: Character[];
  hasContent: boolean;
  canRegenerate: boolean;
  onRegenerate: () => void;
  /** 비주얼 모드의 이전 대화 기록처럼 읽기 전용 목록으로 쓸 때 */
  readOnly?: boolean;
}

/** 일반 모바일 메신저 형태의 메시지 목록 */
export function Messenger({ messages, typing, isGroup, participants, hasContent, canRegenerate, onRegenerate, readOnly }: Props) {
  const ref = useRef<FlatList<Row>>(null);
  const s = useStyles(styles);
  const [limit, setLimit] = useState(MESSAGE_WINDOW);
  const hidden = Math.max(0, messages.length - limit);
  const rows = useMemo(() => toRows(hidden > 0 ? messages.slice(hidden) : messages), [messages, hidden]);
  // 새 메시지·입력 중 표시가 생기면 맨 아래로 간다. 가상화 목록은 아래쪽을 나중에 그리므로 내용 높이가 변할 때마다
  // (사용자가 위로 올려 읽는 중이 아니면) 다시 맨 아래로 맞춘다.
  const stick = useRef(true);
  const lockUntil = useRef(0);
  const toEnd = (animated: boolean) => {
    lockUntil.current = Date.now() + 400; // 이 스크롤이 만드는 onScroll 이벤트는 사용자의 스크롤로 취급하지 않는다
    ref.current?.scrollToEnd({ animated });
  };
  useEffect(() => {
    stick.current = true;
    const t = setTimeout(() => toEnd(true), 50);
    return () => clearTimeout(t);
  }, [messages.length, typing.length]);
  const lastCharId = [...messages].reverse().find((m) => m.role === 'character')?.id;
  const solo = !isGroup ? participants[0] : undefined;
  return (
    <FlatList
      ref={ref}
      data={rows}
      keyExtractor={(r) => r.message.id}
      // 처음부터 최근 메시지 창 전체를 그려야 scrollToEnd가 실제 끝에 닿는다(기본 10개만 그리면 저장된 대화를 열었을 때 맨 아래로 가지 못한다)
      initialNumToRender={Math.min(rows.length, MESSAGE_WINDOW)}
      onContentSizeChange={() => {
        if (stick.current) toEnd(false);
      }}
      onScroll={(e) => {
        if (Date.now() < lockUntil.current) return;
        const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
        stick.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 120;
      }}
      scrollEventThrottle={64}
      contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12, flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        hidden > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => {
              stick.current = false;
              setLimit((l) => l + MESSAGE_WINDOW);
            }} style={s.more}>
            <Text style={s.moreText}>이전 대화 {hidden.toLocaleString('ko-KR')}개 더 보기</Text>
          </Pressable>
        ) : undefined
      }
      ListEmptyComponent={
        <View style={s.empty}>
          {solo ? <Avatar character={solo} size={64} /> : null}
          <Text style={s.emptyTitle}>{solo ? `${solo.nameKo}와(과)의 첫 대화` : '단체 대화를 시작해 보세요'}</Text>
          <Text style={s.emptyText}>{hasContent ? '검수 전 초안 대화 패턴으로 응답해요. 아직 완성된 대화가 아닙니다.' : '현재는 임시 응답(Mock)만 돌아와요.'}</Text>
        </View>
      }
      renderItem={({ item }) => (
        <Bubble row={item} isGroup={isGroup} gapTop={item.first ? 14 : 3}>
          {!readOnly && canRegenerate && item.message.id === lastCharId ? <RegenLink onPress={onRegenerate} /> : null}
        </Bubble>
      )}
      ListFooterComponent={
        <View style={{ gap: 6, marginTop: typing.length ? 12 : 0 }}>
          {typing.map((id) => {
            const ch = getCharacter(id);
            return ch ? <TypingRow key={id} character={ch} /> : null;
          })}
        </View>
      }
    />
  );
}

function Bubble({ row, isGroup, gapTop, children }: { row: Row; isGroup: boolean; gapTop: number; children?: React.ReactNode }) {
  const { message, first, last } = row;
  const s = useStyles(styles);
  const { c } = useTheme();
  const mine = message.role === 'user';
  const ch = message.characterId ? getCharacter(message.characterId) : undefined;
  const th = useCharacterTheme(mine ? undefined : ch);
  const myTh = useCharacterTheme(mine && !isGroup ? ch : undefined);
  if (mine) {
    // 내 말풍선: 개인 대화는 상대 캐릭터의 포인트색, 단체는 앱 공통 포인트색
    const fill = mine && ch && !isGroup ? myTh.fill : c.accent;
    const onFill = mine && ch && !isGroup ? myTh.onFill : c.onAccent;
    return (
      <View style={{ marginTop: gapTop, alignItems: 'flex-end' }}>
        {isGroup && ch && first ? <Text style={s.target}>→ {ch.nameKo}</Text> : null}
        <View style={s.line}>
          {last ? <Text style={s.time}>{formatClock(message.createdAt)}</Text> : null}
          <View style={[s.bubble, s.mine, { backgroundColor: fill }]}>
            <Text style={[s.text, { color: onFill }]}>{message.text}</Text>
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={{ marginTop: gapTop, flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
      <View style={{ width: AVATAR }}>{first && ch ? <Avatar character={ch} size={AVATAR} /> : null}</View>
      <View style={{ flexShrink: 1, maxWidth: '92%', gap: 4 }}>
        {first && ch ? <Text style={[s.name, isGroup && { color: th.accent }]}>{ch.nameKo}</Text> : null}
        <View style={s.line}>
          <View style={[s.bubble, s.theirs]}>
            <Text style={s.text}>{message.text}</Text>
          </View>
          {last ? (
            <Text style={s.time}>
              {formatClock(message.createdAt)}
              <DevTag mock={message.mock} patternId={message.patternId} prefix=" · " />
            </Text>
          ) : null}
        </View>
        <DiagLine debug={message.debug} />
        {children}
      </View>
    </View>
  );
}

function TypingRow({ character }: { character: Character }) {
  const s = useStyles(styles);
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <Avatar character={character} size={AVATAR} />
      <View style={[s.bubble, s.theirs]}>
        <Dots />
      </View>
    </View>
  );
}

const styles = (t: Theme) => ({
  empty: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, paddingVertical: 60, paddingHorizontal: 24 },
  emptyTitle: { color: t.c.text, fontSize: fontSize.lead, fontWeight: fontWeight.semibold, marginTop: 6 },
  emptyText: { color: t.c.textDim, fontSize: fontSize.small, lineHeight: 19, textAlign: 'center' as const, ...koWrap },
  line: { flexDirection: 'row' as const, alignItems: 'flex-end' as const, gap: 6 },
  bubble: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 18, flexShrink: 1 },
  mine: { borderBottomRightRadius: 6, maxWidth: '78%' },
  theirs: { backgroundColor: t.c.surface, borderTopLeftRadius: 6 },
  text: { color: t.c.text, fontSize: fontSize.body, lineHeight: 22, ...koWrap },
  time: { color: t.c.textFaint, fontSize: fontSize.caption, flexShrink: 0, ...({ whiteSpace: 'nowrap' } as object) },
  name: { color: t.c.textDim, fontSize: fontSize.small - 1, fontWeight: fontWeight.medium },
  target: { color: t.c.textFaint, fontSize: fontSize.caption, marginBottom: 2 },
  more: { alignSelf: 'center' as const, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: t.c.surfaceMuted, marginBottom: 6 },
  moreText: { color: t.c.textDim, fontSize: fontSize.small },
});
