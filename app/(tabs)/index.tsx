import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MessageCircle, Plus } from 'lucide-react-native';
import { ACTIVE_CHARACTERS, displayNameEn } from '@/features/characters';
import { APP_NAME, SLOGAN_KO } from '@/constants';
import { Screen } from '@/components/Screen';
import { CharacterArt } from '@/components/CharacterArt';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { GlassCard } from '@/components/GlassCard';
import { ConversationRow } from '@/components/ConversationRow';
import { useChat } from '@/stores/chat';
import { characterTheme } from '@/theme/characterTheme';
import { colors, radius, type as t } from '@/theme/tokens';

const FEATURED = ACTIVE_CHARACTERS[0]!;

export default function Home() {
  const router = useRouter();
  const conversations = useChat((s) => s.conversations);
  const recent = Object.values(conversations)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 3);
  const th = characterTheme(FEATURED);

  const startDirect = (id: string) => {
    const convId = useChat.getState().ensureDirect(id);
    if (convId) router.push(`/chats/${convId}`);
  };

  return (
    <Screen bottomInset={false}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 24, paddingBottom: 32 }}>
        <View>
          <Text style={styles.brand}>{APP_NAME}</Text>
          <Text style={t.dim}>{SLOGAN_KO}</Text>
        </View>

        {/* 버튼 안에 버튼을 중첩하면 웹에서 잘못된 HTML이 되므로, 배너 이동 영역과 대화 버튼을 형제로 둔다 */}
        <View style={[styles.banner, { borderColor: th.accent + '66' }]}>
          <CharacterArt character={FEATURED} variant="hero" backdrop style={StyleSheet.absoluteFill} label={false} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${FEATURED.nameKo} 상세`}
            onPress={() => router.push(`/characters/${FEATURED.id}`)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.bannerText} pointerEvents="box-none">
            <Text style={[t.caption, { color: th.accent }]}>FEATURED</Text>
            <Text style={styles.bannerName}>{FEATURED.nameKo}</Text>
            <Text style={t.dim}>{displayNameEn(FEATURED)}</Text>
            <View style={{ marginTop: 12, alignSelf: 'flex-start' }}>
              <Button
                label="대화하기"
                accent={th.accent}
                icon={<MessageCircle size={16} color="#14112E" />}
                onPress={() => startDirect(FEATURED.id)}
              />
            </View>
          </View>
        </View>

        <View style={{ gap: 12 }}>
          <Text style={t.h2}>캐릭터</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
            {ACTIVE_CHARACTERS.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={c.nameKo}
                onPress={() => router.push(`/characters/${c.id}`)}
                style={styles.chara}
              >
                <Avatar character={c} size={64} ring />
                <Text style={styles.charaName} numberOfLines={2}>
                  {c.nameKo}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={{ gap: 12 }}>
          <View style={styles.rowBetween}>
            <Text style={t.h2}>최근 대화</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push('/groups/create')} style={styles.link}>
              <Plus size={14} color={colors.lavender} />
              <Text style={{ color: colors.lavender, fontSize: 13, fontWeight: '600' }}>단체방</Text>
            </Pressable>
          </View>
          {recent.length === 0 ? (
            <GlassCard style={{ alignItems: 'center', gap: 6, paddingVertical: 28 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>아직 대화가 없어요</Text>
              <Text style={[t.dim, { textAlign: 'center' }]}>캐릭터를 골라 첫 대화를 시작해 보세요.</Text>
            </GlassCard>
          ) : (
            recent.map((c) => <ConversationRow key={c.id} conversation={c} />)
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { fontSize: 32, fontWeight: '800', color: colors.text, letterSpacing: 0.5 },
  banner: { height: 220, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, justifyContent: 'flex-end' },
  bannerText: { padding: 18 },
  bannerName: { fontSize: 28, fontWeight: '800', color: colors.text },
  chara: { width: 74, alignItems: 'center', gap: 6 },
  charaName: { color: colors.text, fontSize: 12, textAlign: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 8 },
});
