import { Pressable, ScrollView, Text, View } from 'react-native';
import type { Character } from '@/types';
import { fontSize, fontWeight, radius } from '@/theme/tokens';
import { useCharacterTheme, useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '../Avatar';

/** 단체방의 지목(말을 걸 대상) 선택: 한 줄짜리 작은 칩. 선택하지 않으면 전체에게 말한다. */
export function TargetBar({ participants, target, onChange }: { participants: Character[]; target: string | null; onChange: (id: string | null) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ height: 42 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 6, alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="전체에게 말하기"
          accessibilityState={{ selected: target === null }}
          onPress={() => onChange(null)}
          style={{ minHeight: 30, paddingHorizontal: 12, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: target === null ? c.accent : c.surfaceMuted }}
        >
          <Text style={{ color: target === null ? c.onAccent : c.textDim, fontSize: fontSize.small - 1, fontWeight: fontWeight.semibold }}>전체</Text>
        </Pressable>
        {participants.map((p) => (
          <TargetChip key={p.id} character={p} on={target === p.id} onPress={() => onChange(target === p.id ? null : p.id)} />
        ))}
      </ScrollView>
    </View>
  );
}

function TargetChip({ character, on, onPress }: { character: Character; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const th = useCharacterTheme(character);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${character.nameKo} 지목`}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{ minHeight: 30, paddingLeft: 3, paddingRight: 11, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: on ? th.fill : c.surfaceMuted }}
    >
      <Avatar character={character} size={24} />
      <Text style={{ color: on ? th.onFill : c.textDim, fontSize: fontSize.small - 1, fontWeight: fontWeight.semibold }}>{character.nameKo}</Text>
    </Pressable>
  );
}
