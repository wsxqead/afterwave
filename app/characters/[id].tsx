import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, MessageCircle } from 'lucide-react-native';
import { displayNameEn, getActiveCharacter } from '@/features/characters';
import { hasDialogueContent } from '@/engines/dialogue';
import { getArt, type ArtVariant } from '@/features/assets';
import { Screen } from '@/components/Screen';
import { Header } from '@/components/Header';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { Notice } from '@/components/Notice';
import { ArtFigure } from '@/components/ArtFigure';
import { ArtViewer } from '@/components/ArtViewer';
import { researchLabel, verificationLabel } from '@/components/labels';
import { useChat } from '@/stores/chat';
import { useBoxSize } from '@/utils/useBoxSize';
import { elementLabel, fontSize, fontWeight, radius } from '@/theme/tokens';
import { useCharacterTheme, useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';

const GALLERY: { variant: ArtVariant; label: string }[] = [
  { variant: 'card', label: '상반신' },
  { variant: 'splash', label: '일러스트' },
  { variant: 'portrait', label: '프로필' },
];

/** 캐릭터 소개·감상 화면. 전신 일러스트가 중심이고, 연구·출처 정보는 아래 접힌 영역으로 분리한다. */
export default function CharacterDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const ch = getActiveCharacter(id ?? '');
  const { c } = useTheme();
  const th = useCharacterTheme(ch);
  const s = useStyles(styles);
  const [box, onLayout] = useBoxSize();
  const [viewer, setViewer] = useState<{ variant: ArtVariant; label: string } | null>(null);
  const [info, setInfo] = useState(false);
  const hasChat = useChat((st) => (ch ? st.hasConversation(`direct-${ch.id}`) : false));

  if (!ch)
    return (
      <Screen>
        <Header title="캐릭터" />
        <Text style={{ color: c.textDim, padding: 24 }}>아직 이용할 수 없는 캐릭터입니다.</Text>
      </Screen>
    );

  const open = () => {
    const convId = useChat.getState().ensureDirect(ch.id);
    if (convId) router.push(`/chats/${convId}`);
  };
  const landscape = box.w > box.h * 1.1 && box.w > 560;
  const heroH = Math.round(Math.min(Math.max(box.h * 0.66, 360), 620));
  const gallery = GALLERY.filter((g) => getArt(ch.id, g.variant)?.kind !== undefined);
  const hasImages = !!getArt(ch.id, 'detail');

  const hero = (
    <View style={[s.hero, { backgroundColor: th.background }, landscape ? { flex: 1 } : { height: heroH }]}>
      <ArtFigure
        characterId={ch.id}
        variant="detail"
        fit="contain"
        anchor="bottom"
        fill={0.96}
        padTop={0.1}
        style={{ position: 'absolute', left: 0, right: 0, top: landscape ? 0 : 36, bottom: 0 }}
        fallback={<Text style={{ color: th.accent, fontSize: 96, fontWeight: '600', textAlign: 'center', marginTop: 90, opacity: 0.4 }}>{ch.nameKo.slice(0, 1)}</Text>}
      />
      <Header title={ch.nameKo} overlay />
    </View>
  );

  const body = (
    <View style={s.body}>
      <View style={{ gap: 2 }}>
        <Text style={s.en}>{displayNameEn(ch)}</Text>
      </View>
      <Button label={hasChat ? '대화 이어가기' : '대화하기'} fill={{ fill: th.fill, onFill: th.onFill }} icon={<MessageCircle size={18} color={th.onFill} />} onPress={open} block />
      <Notice>
        {hasDialogueContent(ch.id)
          ? '이 캐릭터의 대화는 검수 전 초안 패턴으로 응답해요. 아직 완성된 대화가 아닙니다.'
          : '이 캐릭터는 아직 임시 응답(Mock)만 지원해요. 원작 연구와 대화 제작 전입니다.'}
      </Notice>

      <Section title="프로필">
        <ListRow title="이름" value={ch.nameKo} />
        <ListRow title="영문명" value={displayNameEn(ch)} />
      </Section>

      <Section title="소개">
        <View style={s.pending}>
          <Text style={s.pendingText}>{ch.summary ?? '원작 자료 정리 전이라 준비 중이에요. 확인되지 않은 설정을 임의로 쓰지 않았습니다.'}</Text>
        </View>
      </Section>
      <Section title="스토리">
        <View style={s.pending}>
          <Text style={s.pendingText}>준비 중이에요.</Text>
        </View>
      </Section>

      {gallery.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={s.secTitle}>일러스트</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
            {gallery.map((g) => (
              <Pressable key={g.variant} accessibilityRole="button" accessibilityLabel={`${g.label} 크게 보기`} onPress={() => setViewer(g)} style={{ gap: 6 }}>
                <View style={{ width: 132, height: 168, borderRadius: radius.md, overflow: 'hidden', backgroundColor: th.background }}>
                  <ArtFigure characterId={ch.id} variant={g.variant} fit="contain" anchor="center" fill={0.96} style={{ flex: 1 }} />
                </View>
                <Text style={{ color: c.textDim, fontSize: fontSize.small - 1, textAlign: 'center' }}>{g.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View>
        <Pressable accessibilityRole="button" accessibilityLabel="출처 및 정보" accessibilityState={{ expanded: info }} onPress={() => setInfo((v) => !v)} style={s.infoHead}>
          <Text style={s.infoTitle}>출처 및 정보</Text>
          {info ? <ChevronUp size={18} color={c.textDim} /> : <ChevronDown size={18} color={c.textDim} />}
        </Pressable>
        {info ? (
          <Section>
            <ListRow title="원작 연구" value={researchLabel[ch.researchStatus]} />
            <ListRow title="이름·속성 확인" value={verificationLabel[ch.verification]} />
            <ListRow title="게임 속성" value={elementLabel[ch.element]} />
            <ListRow title="이미지" value={ch.image.status === 'licensed' ? '사용 조건 확인됨' : hasImages ? '사용자 제공 · 권리 미확인 · 비공개' : '미확보'} />
          </Section>
        ) : null}
      </View>
    </View>
  );

  return (
    <Screen topInset={false} bottomInset={false}>
      <View style={{ flex: 1, paddingTop: 0 }} onLayout={onLayout}>
        {landscape ? (
          <View style={{ flex: 1, flexDirection: 'row' }}>
            <View style={{ flex: 1 }}>{hero}</View>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 40 }}>
              {body}
            </ScrollView>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
            {hero}
            {body}
          </ScrollView>
        )}
      </View>
      <ArtViewer character={ch} variant={viewer?.variant ?? null} label={viewer?.label ?? ''} onClose={() => setViewer(null)} />
    </Screen>
  );
}

const styles = (t: Theme) => ({
  hero: { overflow: 'hidden' as const },
  body: { padding: 16, gap: 18 },
  en: { color: t.c.textDim, fontSize: fontSize.body },
  pending: { padding: 16 },
  pendingText: { color: t.c.textDim, fontSize: fontSize.small + 1, lineHeight: 20 },
  secTitle: { color: t.c.textDim, fontSize: fontSize.small, fontWeight: fontWeight.medium, paddingHorizontal: 16 },
  infoHead: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, minHeight: 44, paddingHorizontal: 16 },
  infoTitle: { color: t.c.textDim, fontSize: fontSize.small, fontWeight: fontWeight.medium },
});
