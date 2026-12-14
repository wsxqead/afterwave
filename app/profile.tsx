import { TextInput, View } from 'react-native';
import { SubScreen } from '@/components/SubScreen';
import { Section } from '@/components/Section';
import { Notice } from '@/components/Notice';
import { useSettings } from '@/stores/settings';
import { fontSize, touch } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function Profile() {
  const { c } = useTheme();
  const nickname = useSettings((s) => s.nickname);
  return (
    <SubScreen title="사용자 프로필">
      <Section title="호칭" footer="캐릭터가 나를 부를 이름이에요.">
        <View style={{ paddingHorizontal: 16 }}>
          <TextInput
            value={nickname}
            onChangeText={useSettings.getState().setNickname}
            maxLength={16}
            accessibilityLabel="호칭"
            placeholderTextColor={c.textFaint}
            style={{ minHeight: touch + 4, color: c.text, fontSize: fontSize.body, ...({ outlineStyle: 'none' } as object) }}
          />
        </View>
      </Section>
      <Notice>호칭은 앱을 종료하면 초기화돼요. 프로필 이미지 등 추가 항목은 이후 단계에서 구현됩니다.</Notice>
    </SubScreen>
  );
}
