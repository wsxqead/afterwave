import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';
import { displayNameEn, getActiveCharacter } from '@/features/characters';
import { Screen } from '@/components/Screen';
import { Header } from '@/components/Header';
import { CharacterArt } from '@/components/CharacterArt';
import { getArt } from '@/features/assets';
import { Button } from '@/components/Button';
import { GlassCard } from '@/components/GlassCard';
import { Notice } from '@/components/Notice';
import { Tag } from '@/components/Tag';
import { researchLabel, verificationLabel } from '@/components/labels';
import { useChat } from '@/stores/chat';
import { characterTheme } from '@/theme/characterTheme';
import { colors, elementLabel, type as t } from '@/theme/tokens';

export default function CharacterDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const ch = getActiveCharacter(id ?? '');
  const hasChat = useChat((s) => `direct-${id}` in s.conversations);

  if (!ch)
    return (
      <Screen>
        <Header title="캐릭터" />
        <Text style={{ color: colors.textDim, padding: 24, lineHeight: 22 }}>
          이 캐릭터는 아직 이용할 수 없어요. 이후 업데이트에서 추가될 예정입니다.
        </Text>
      </Screen>
    );
  const th = characterTheme(ch);
  const open = () => {
    const convId = useChat.getState().ensureDirect(ch.id);
    if (convId) router.push(`/chats/${convId}`);
  };

  return (
    <Screen tint={th.background}>
      <Header title={ch.nameKo} subtitle={displayNameEn(ch)} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
        <CharacterArt character={ch} variant="detail" style={{ height: 420, borderRadius: 22, borderWidth: 1, borderColor: th.accent + '55' }} />
        <View style={{ gap: 8 }}>
          <Text style={t.title}>{ch.nameKo}</Text>
          <View style={styles.tags}>
            <Tag label={elementLabel[ch.element]} color={th.accent} />
            <Tag label={researchLabel[ch.researchStatus]} color={colors.textDim} />
            <Tag label={verificationLabel[ch.verification]} color={colors.blue} />
          </View>
        </View>
        <Button
          label={hasChat ? '대화 이어가기' : '개인 대화 시작'}
          accent={th.accent}
          icon={<MessageCircle size={18} color="#14112E" />}
          onPress={open}
        />
        <GlassCard style={{ gap: 10 }}>
          <Text style={t.h2}>프로필</Text>
          <Row k="한국어 이름" v={ch.nameKo} />
          <Row k="영문명" v={displayNameEn(ch)} />
          <Row k="속성" v={elementLabel[ch.element]} />
          <Row k="이미지" v={ch.image.status === 'licensed' ? '사용 조건 확인됨' : getArt(ch.id, 'detail') ? '사용자 제공(권리 미확인·비공개)' : '미확보 (placeholder)'} />
        </GlassCard>
        {getArt(ch.id, 'splash')?.kind === 'splash' ? (
          <View style={{ gap: 8 }}>
            <Text style={t.h2}>소개 일러스트</Text>
            <CharacterArt character={ch} variant="splash" label={false} style={{ aspectRatio: 1, borderRadius: 22, borderWidth: 1, borderColor: th.accent + '55' }} />
          </View>
        ) : null}
        <Notice title="성격·스토리는 아직 비어 있어요">
          원작 자료 분석 전이라 성격, 말투, 관계 정보를 임의로 작성하지 않았습니다. 대화 응답도 Mock이며 원작 재현 결과가 아닙니다.
        </Notice>
      </ScrollView>
    </Screen>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.row}>
      <Text style={{ color: colors.textFaint, fontSize: 13 }}>{k}</Text>
      <Text style={{ color: colors.text, fontSize: 14 }}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
});
