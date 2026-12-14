import { FlatList, Text, View } from 'react-native';
import { ACTIVE_CHARACTERS } from '@/features/characters';
import { Screen } from '@/components/Screen';
import { CharacterCard } from '@/components/CharacterCard';
import { colors, type as t } from '@/theme/tokens';

export default function Characters() {
  return (
    <Screen bottomInset={false}>
      <FlatList
        data={ACTIVE_CHARACTERS}
        keyExtractor={(c) => c.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 8, gap: 4 }}>
            <Text style={t.title}>캐릭터</Text>
            <Text style={[t.dim, { color: colors.textDim }]}>{ACTIVE_CHARACTERS.length}명 · 원작 연구 전이라 기본 정보만 표시됩니다.</Text>
          </View>
        }
        renderItem={({ item }) => <CharacterCard character={item} />}
      />
    </Screen>
  );
}
