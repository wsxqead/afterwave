import { Text, View } from 'react-native';
import { SubScreen } from '@/components/SubScreen';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { ACTIVE_CHARACTERS, getActiveCharacter } from '@/features/characters';
import { useSettings } from '@/stores/settings';
import { THEME_MODES } from '@/theme/modes';
import { fontSize, radius } from '@/theme/tokens';
import { useCharacterTheme, useTheme } from '@/theme/ThemeProvider';

/** 디자인 설정: 시스템 설정 따르기 / 라이트 / 다크. 선택하면 앱 전체와 이 화면에 바로 반영된다. */
export default function Appearance() {
  const { c, scheme, mode } = useTheme();
  const featuredId = useSettings((s) => s.featuredId);
  const ch = (featuredId ? getActiveCharacter(featuredId) : undefined) ?? ACTIVE_CHARACTERS[0]!;
  const th = useCharacterTheme(ch);
  return (
    <SubScreen title="디자인">
      <Section title="화면 모드" footer={mode === 'system' ? `지금은 기기 설정에 따라 ${scheme === 'dark' ? '다크' : '라이트'} 모드로 보여요.` : undefined}>
        {THEME_MODES.map(([k, label]) => (
          <ListRow key={k} title={label} selected={mode === k} accessibilityRole="radio" onPress={() => useSettings.getState().setThemeMode(k)} />
        ))}
      </Section>
      <View style={{ gap: 8 }}>
        <Text style={{ color: c.textDim, fontSize: fontSize.small, paddingHorizontal: 16 }}>미리보기</Text>
        <View style={{ backgroundColor: c.bg, borderRadius: radius.lg, padding: 14, gap: 8, borderWidth: 1, borderColor: c.divider }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: c.surface, borderRadius: 18, borderTopLeftRadius: 6, paddingHorizontal: 13, paddingVertical: 9 }}>
            <Text style={{ color: c.text, fontSize: fontSize.body }}>안녕하세요. 이렇게 보여요.</Text>
          </View>
          <View style={{ alignSelf: 'flex-end', backgroundColor: th.fill, borderRadius: 18, borderBottomRightRadius: 6, paddingHorizontal: 13, paddingVertical: 9 }}>
            <Text style={{ color: th.onFill, fontSize: fontSize.body }}>{ch.nameKo}의 포인트색</Text>
          </View>
        </View>
      </View>
    </SubScreen>
  );
}
