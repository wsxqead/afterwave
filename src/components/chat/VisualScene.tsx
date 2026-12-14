import { type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { History } from 'lucide-react-native';
import type { ChatMessage, Character } from '@/types';
import { getCharacter } from '@/features/characters';
import { alpha } from '@/theme/colors';
import { fontSize, fontWeight, koWrap, radius } from '@/theme/tokens';
import { useCharacterTheme, useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';
import { Avatar } from '../Avatar';
import { ArtFigure } from '../ArtFigure';
import { Dots, DiagLine, DevTagLine, RegenLink } from './shared';

interface Props {
  messages: ChatMessage[];
  typing: string[];
  participants: Character[];
  isGroup: boolean;
  target: string | null;
  onTarget: (id: string | null) => void;
  canRegenerate: boolean;
  onRegenerate: () => void;
  onHistory: () => void;
  /** 지목 선택(단체)과 입력창. 장면이 배치를 맡는다(가로 모드에서는 대사창 옆 열에 놓인다). */
  targetBar: ReactNode;
  composer: ReactNode;
  landscape: boolean;
  /** 현재 발화자가 바뀔 때 상위(셸)가 배경색을 맞추도록 알린다 */
  speakerId?: string;
}

/** 현재 발화자를 정한다: 입력 중인 캐릭터 → 마지막으로 말한 캐릭터 → 첫 참여자 */
export function pickSpeaker(messages: ChatMessage[], typing: string[], participants: Character[]): Character | undefined {
  const lastChar = [...messages].reverse().find((m) => m.role === 'character');
  const id = typing[typing.length - 1] ?? lastChar?.characterId ?? participants[0]?.id;
  return (id ? getCharacter(id) : undefined) ?? participants[0];
}

/** 비주얼 노벨형 장면: 캐릭터가 화면에 통합되어 크게 보이고, 대사창이 하단에 겹친다. 이미지를 어둡게 덮지 않는다. */
export function VisualScene({ messages, typing, participants, isGroup, target, onTarget, canRegenerate, onRegenerate, onHistory, targetBar, composer, landscape }: Props) {
  const { c, isDark } = useTheme();
  const s = useStyles(styles);
  const speaker = pickSpeaker(messages, typing, participants);
  const th = useCharacterTheme(speaker);
  const lastChar = [...messages].reverse().find((m) => m.role === 'character');
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const isTyping = typing.length > 0;
  const showLine = lastChar && (!lastUser || lastChar.createdAt >= lastUser.createdAt || !isTyping);
  if (!speaker) return null;

  const figure = (
    <View style={[s.figureWrap, { backgroundColor: th.background }]}>
      <ArtFigure
        characterId={speaker.id}
        variant="visual"
        emotion={lastChar?.characterId === speaker.id ? lastChar.emotion : undefined}
        fit="cover"
        anchor="top"
        padTop={0.015}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
      {isGroup ? (
        <View style={s.strip}>
          {participants.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`${p.nameKo} 지목`}
              accessibilityState={{ selected: target === p.id }}
              hitSlop={4}
              onPress={() => onTarget(target === p.id ? null : p.id)}
              style={{ opacity: p.id === speaker.id || target === p.id ? 1 : 0.6 }}
            >
              <Avatar character={p} size={34} ring={p.id === speaker.id || target === p.id} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );

  const panelBg = alpha(isDark ? '#15171D' : '#FFFFFF', isDark ? 0.82 : 0.88);
  const dialogue = (
    <View style={[s.panel, { backgroundColor: panelBg }, landscape && { flex: 1 }]}>
      <View style={s.nameRow}>
        <View style={[s.namePill, { backgroundColor: th.fill }]}>
          <Text style={[s.nameText, { color: th.onFill }]}>{speaker.nameKo}</Text>
        </View>
        {lastUser ? (
          <Text style={s.userLine} numberOfLines={1}>
            나: {lastUser.text}
          </Text>
        ) : null}
      </View>
      <ScrollView style={landscape ? { flex: 1 } : { maxHeight: 150 }} contentContainerStyle={{ paddingVertical: 4 }}>
        {isTyping ? (
          <Dots />
        ) : showLine && lastChar ? (
          <>
            <Text style={s.line}>{lastChar.text}</Text>
            <DevTagLine mock={lastChar.mock} patternId={lastChar.patternId} />
            <DiagLine debug={lastChar.debug} />
          </>
        ) : (
          <Text style={[s.line, { color: c.textFaint }]}>메시지를 보내면 이곳에 대사가 표시돼요.</Text>
        )}
      </ScrollView>
      <View style={s.panelFoot}>
        {canRegenerate && !isTyping ? <RegenLink onPress={onRegenerate} /> : <View />}
        <Pressable accessibilityRole="button" accessibilityLabel="이전 대화 기록" onPress={onHistory} hitSlop={8} style={s.historyBtn}>
          <History size={15} color={c.textDim} />
          <Text style={s.historyText}>기록</Text>
        </Pressable>
      </View>
    </View>
  );

  if (landscape) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: th.background }}>
        <View style={{ flex: 1.1 }}>{figure}</View>
        <View style={{ flex: 1, backgroundColor: c.bg }}>
          <View style={{ flex: 1, padding: 10 }}>{dialogue}</View>
          {targetBar}
          {composer}
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: th.background }}>
      <View style={{ flex: 1 }}>
        {figure}
        <View style={s.panelWrap} pointerEvents="box-none">
          {dialogue}
        </View>
      </View>
      {targetBar}
      {composer}
    </View>
  );
}

const styles = (t: Theme) => ({
  figureWrap: { flex: 1, overflow: 'hidden' as const },
  strip: { position: 'absolute' as const, top: 8, left: 12, flexDirection: 'row' as const, gap: 8 },
  panelWrap: { position: 'absolute' as const, left: 0, right: 0, bottom: 0, padding: 12 },
  panel: { borderRadius: radius.lg, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  nameRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, marginBottom: 6 },
  namePill: { paddingHorizontal: 12, minHeight: 26, borderRadius: radius.pill, justifyContent: 'center' as const },
  nameText: { fontSize: fontSize.small, fontWeight: fontWeight.semibold },
  userLine: { flex: 1, color: t.c.textFaint, fontSize: fontSize.caption + 1 },
  line: { color: t.c.text, fontSize: fontSize.lead, lineHeight: 25, ...koWrap },
  panelFoot: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginTop: 2 },
  historyBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, minHeight: 28 },
  historyText: { color: t.c.textDim, fontSize: fontSize.caption + 1 },
});
