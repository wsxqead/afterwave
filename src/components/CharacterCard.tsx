import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { type Character } from '@/types';
import { displayNameEn } from '@/features/characters';
import { fontSize, fontWeight, radius } from '@/theme/tokens';
import { useCharacterTheme, useTheme } from '@/theme/ThemeProvider';
import { ArtFigure } from './ArtFigure';

/** 캐릭터 목록 카드: 상반신 일러스트 + 이름. 모든 카드는 같은 크기이고 이미지 위에 글자를 겹치지 않는다. */
export function CharacterCard({ character }: { character: Character }) {
  const router = useRouter();
  const { c } = useTheme();
  const th = useCharacterTheme(character);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${character.nameKo} 상세`}
      onPress={() => router.push(`/characters/${character.id}`)}
      style={({ pressed }) => ({ flex: 1, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: th.background, opacity: pressed ? 0.9 : 1 })}
    >
      <ArtFigure characterId={character.id} variant="card" fit="cover" anchor="top" padTop={0.02} style={{ aspectRatio: 0.82 }} />
      <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12, gap: 1 }}>
        <Text style={{ color: c.text, fontSize: fontSize.lead, fontWeight: fontWeight.semibold }} numberOfLines={1}>
          {character.nameKo}
        </Text>
        <Text style={{ color: c.textDim, fontSize: fontSize.caption + 1 }} numberOfLines={1}>
          {displayNameEn(character)}
        </Text>
      </View>
    </Pressable>
  );
}
