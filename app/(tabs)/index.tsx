import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight, MessageCircle, User } from 'lucide-react-native';
import { ACTIVE_CHARACTERS, displayNameEn, getActiveCharacter } from '@/features/characters';
import { APP_NAME } from '@/constants';
import { Screen } from '@/components/Screen';
import { ArtFigure } from '@/components/ArtFigure';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { ConversationRow } from '@/components/ConversationRow';
import { useChat } from '@/stores/chat';
import { useSettings } from '@/stores/settings';
import { useBoxSize } from '@/utils/useBoxSize';
import { alpha } from '@/theme/colors';
import { fontSize, fontWeight, koWrap } from '@/theme/tokens';
import { useCharacterTheme, useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';

/** 홈: 대표 캐릭터를 크게 보여 주는 로비. 대표 캐릭터는 5명 중에서 고를 수 있다. */
export default function Home() {
  const router = useRouter();
  const { c } = useTheme();
  const s = useStyles(styles);
  const [box, onLayout] = useBoxSize();
  const featuredId = useSettings((st) => st.featuredId);
  const featured = (featuredId ? getActiveCharacter(featuredId) : undefined) ?? ACTIVE_CHARACTERS[0]!;
  const th = useCharacterTheme(featured);
  const conversations = useChat((st) => st.conversations);
  const recent = Object.values(conversations)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 3);

  const startDirect = () => {
    const convId = useChat.getState().ensureDirect(featured.id);
    if (convId) router.push(`/chats/${convId}`);
  };
  const landscape = box.w > box.h * 1.1 && box.w > 560;
  const heroH = landscape ? Math.max(280, box.h - 60) : Math.round(Math.min(Math.max(box.h * 0.5, 320), 520));

  const hero = (
    <View style={[s.hero, { backgroundColor: th.background, height: landscape ? undefined : heroH, flex: landscape ? 1 : undefined }]}>
      <ArtFigure characterId={featured.id} variant="hero" fit="cover" anchor="top" padTop={0.03} style={{ ...absoluteFillStyle }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${featured.nameKo} 상세`}
        onPress={() => router.push(`/characters/${featured.id}`)}
        style={absoluteFillStyle}
      />
      <LinearGradient colors={[alpha(th.background, 0), alpha(th.background, 0.92)]} style={s.fade} pointerEvents="none" />
      <View style={s.heroText} pointerEvents="box-none">
        <Text style={[s.name, { color: c.text }]}>{featured.nameKo}</Text>
        <Text style={s.en}>{displayNameEn(featured)}</Text>
      </View>
    </View>
  );

  const selector = <CharacterRow activeId={featured.id} />;

  const recentBlock = (
    <View style={{ marginTop: 8 }}>
      <View style={s.sectionHead}>
        <Text style={s.sectionTitle}>최근 대화</Text>
        {recent.length > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="대화 전체 보기" onPress={() => router.push('/chats')} hitSlop={8} style={s.more}>
            <Text style={s.moreText}>전체</Text>
            <ChevronRight size={14} color={c.textDim} />
          </Pressable>
        ) : null}
      </View>
      {recent.length === 0 ? <Text style={s.empty}>아직 대화가 없어요. 대표 캐릭터와 첫 대화를 시작해 보세요.</Text> : recent.map((cv) => <ConversationRow key={cv.id} conversation={cv} />)}
    </View>
  );

  const header = (
    <View style={s.top}>
      <Text style={s.brand}>{APP_NAME}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="사용자 프로필" hitSlop={8} onPress={() => router.push('/profile')} style={s.profileBtn}>
        <User size={21} color={c.text} />
      </Pressable>
    </View>
  );

  const cta = (
    <View style={s.ctaRow}>
      <Button label="대화하기" fill={{ fill: th.fill, onFill: th.onFill }} icon={<MessageCircle size={18} color={th.onFill} />} onPress={startDirect} />
    </View>
  );

  return (
    <Screen bottomInset={false}>
      <View style={{ flex: 1 }} onLayout={onLayout}>
        {landscape ? (
          <View style={{ flex: 1, flexDirection: 'row' }}>
            <View style={{ flex: 1 }}>
              {header}
              {hero}
            </View>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
              <View style={{ paddingTop: 12 }}>{cta}</View>
              {selector}
              {recentBlock}
            </ScrollView>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
            {header}
            {hero}
            {cta}
            {selector}
            {recentBlock}
          </ScrollView>
        )}
      </View>
    </Screen>
  );
}

const absoluteFillStyle = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };

/** 5명이 한 화면에 들어오면 균등 배치, 넘치면(Cycle 2 등) 가로 스크롤. 누르면 대표 캐릭터가 바뀐다. */
function CharacterRow({ activeId }: { activeId: string }) {
  const s = useStyles(styles);
  const [box, onLayout] = useBoxSize();
  const CELL = 72;
  const fits = box.w > 0 && ACTIVE_CHARACTERS.length * CELL <= box.w;
  const cells = ACTIVE_CHARACTERS.map((ch) => (
    <CharacterChip key={ch.id} id={ch.id} active={ch.id === activeId} stretch={fits} cell={CELL} />
  ));
  return (
    <View onLayout={onLayout} style={s.rowWrap}>
      <Text style={s.sectionTitleRow}>대표 캐릭터</Text>
      {fits ? (
        <View style={{ flexDirection: 'row', marginTop: 10 }}>{cells}</View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ marginTop: 10, paddingRight: 8 }}>
          {cells}
        </ScrollView>
      )}
    </View>
  );
}

function CharacterChip({ id, active, stretch, cell }: { id: string; active: boolean; stretch: boolean; cell: number }) {
  const ch = getActiveCharacter(id)!;
  const th = useCharacterTheme(ch);
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${ch.nameKo}을(를) 대표 캐릭터로`}
      accessibilityState={{ selected: active }}
      onPress={() => useSettings.getState().setFeaturedId(id)}
      style={{ flex: stretch ? 1 : undefined, width: stretch ? undefined : cell, alignItems: 'center', gap: 6 }}
    >
      <View style={{ padding: 3, borderRadius: 999, borderWidth: 2, borderColor: active ? th.fill : 'transparent' }}>
        <Avatar character={ch} size={48} />
      </View>
      <Text numberOfLines={2} style={{ fontSize: fontSize.caption + 1, lineHeight: 14, textAlign: 'center', minHeight: 28, ...koWrap, color: active ? c.text : c.textDim, fontWeight: active ? fontWeight.semibold : fontWeight.regular, maxWidth: cell }}>
        {ch.nameKo}
      </Text>
    </Pressable>
  );
}

const styles = (t: Theme) => ({
  top: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, paddingHorizontal: 20, minHeight: 52 },
  brand: { color: t.c.text, fontSize: 20, fontWeight: fontWeight.semibold, letterSpacing: 0.6 },
  profileBtn: { width: 40, height: 40, alignItems: 'center' as const, justifyContent: 'center' as const },
  hero: { marginHorizontal: 0, overflow: 'hidden' as const, justifyContent: 'flex-end' as const },
  fade: { position: 'absolute' as const, left: 0, right: 0, bottom: 0, height: 130 },
  heroText: { paddingHorizontal: 20, paddingBottom: 14 },
  name: { fontSize: fontSize.display, fontWeight: fontWeight.semibold, letterSpacing: -0.3 },
  en: { color: t.c.textDim, fontSize: fontSize.small, marginTop: 2 },
  ctaRow: { paddingHorizontal: 20, paddingTop: 14 },
  rowWrap: { paddingHorizontal: 12, paddingTop: 22 },
  sectionHead: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4 },
  sectionTitle: { color: t.c.textDim, fontSize: fontSize.small, fontWeight: fontWeight.medium },
  sectionTitleRow: { color: t.c.textDim, fontSize: fontSize.small, fontWeight: fontWeight.medium, paddingHorizontal: 8 },
  more: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 2 },
  moreText: { color: t.c.textDim, fontSize: fontSize.small },
  empty: { color: t.c.textFaint, fontSize: fontSize.small, paddingHorizontal: 20, paddingVertical: 10, lineHeight: 19 },
});
