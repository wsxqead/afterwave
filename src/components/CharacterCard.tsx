import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { type Character } from '@/types';
import { CharacterArt } from './CharacterArt';
import { displayNameEn } from '@/features/characters';
import { Tag } from './Tag';
import { researchLabel } from './labels';
import { characterTheme } from '@/theme/characterTheme';
import { colors, elementLabel, radius } from '@/theme/tokens';

export function CharacterCard({ character }: { character: Character }) {
  const router = useRouter();
  const th = characterTheme(character);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${character.nameKo} 상세`}
      onPress={() => router.push(`/characters/${character.id}`)}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.85 : 1, borderColor: th.accent + '44' }]}
    >
      <CharacterArt character={character} variant="card" label={false} style={{ aspectRatio: 3 / 4 }} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {character.nameKo}
        </Text>
        <Text style={styles.en} numberOfLines={1}>
          {displayNameEn(character)}
        </Text>
        <View style={styles.tags}>
          <Tag label={elementLabel[character.element]} color={th.accent} />
          <Tag label={researchLabel[character.researchStatus]} color={colors.textDim} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, backgroundColor: colors.surface },
  info: { padding: 12, gap: 2 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  en: { color: colors.textFaint, fontSize: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
});
