import { FlatList, Text, View } from 'react-native';
import { ACTIVE_CHARACTERS } from '@/features/characters';
import { Screen } from '@/components/Screen';
import { CharacterCard } from '@/components/CharacterCard';
import { useBoxSize } from '@/utils/useBoxSize';
import { fontSize, fontWeight } from '@/theme/tokens';
import { useStyles, type Theme } from '@/theme/ThemeProvider';
import type { Character } from '@/types';

const GAP = 12;
/** 영역 너비에 따라 열 수를 정한다(2열 기본, 넓으면 3~4열). Cycle 2의 10명까지 같은 규칙으로 동작한다. */
const columnsFor = (w: number) => (w >= 900 ? 4 : w >= 640 ? 3 : 2);

/** 일러스트 중심 갤러리. 마지막 줄이 비어도 카드는 같은 너비·높이를 유지한다. */
export default function Characters() {
  const s = useStyles(styles);
  const [box, onLayout] = useBoxSize();
  const cols = columnsFor(box.w);
  const pad = (cols - (ACTIVE_CHARACTERS.length % cols || cols)) % cols;
  const data: (Character | null)[] = [...ACTIVE_CHARACTERS, ...Array.from({ length: pad }, () => null)];
  return (
    <Screen bottomInset={false}>
      <View style={{ flex: 1 }} onLayout={onLayout}>
        {box.w > 0 ? (
          <FlatList
            key={cols}
            data={data}
            keyExtractor={(c, i) => c?.id ?? `pad-${i}`}
            numColumns={cols}
            columnWrapperStyle={{ gap: GAP }}
            contentContainerStyle={{ padding: 16, gap: GAP, paddingBottom: 32 }}
            ListHeaderComponent={
              <View style={s.head}>
                <Text style={s.title}>캐릭터</Text>
                <Text style={s.count}>{ACTIVE_CHARACTERS.length}명</Text>
              </View>
            }
            renderItem={({ item }) => (item ? <CharacterCard character={item} /> : <View style={{ flex: 1 }} />)}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = (t: Theme) => ({
  head: { flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 8, paddingTop: 6, paddingBottom: 6 },
  title: { color: t.c.text, fontSize: fontSize.title, fontWeight: fontWeight.semibold },
  count: { color: t.c.textFaint, fontSize: fontSize.small },
});
