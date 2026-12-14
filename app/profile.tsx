import { Text, TextInput } from 'react-native';
import { SubScreen } from '@/components/SubScreen';
import { GlassCard } from '@/components/GlassCard';
import { Notice } from '@/components/Notice';
import { useSettings } from '@/stores/settings';
import { colors, radius, touch, type as t } from '@/theme/tokens';

export default function Profile() {
  const nickname = useSettings((s) => s.nickname);
  return (
    <SubScreen title="사용자 프로필">
      <GlassCard style={{ gap: 10 }}>
        <Text style={t.h2}>호칭</Text>
        <Text style={t.dim}>캐릭터가 나를 부를 이름입니다.</Text>
        <TextInput
          value={nickname}
          onChangeText={useSettings.getState().setNickname}
          maxLength={16}
          accessibilityLabel="호칭"
          style={{
            minHeight: touch,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            paddingHorizontal: 14,
            color: colors.text,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        />
      </GlassCard>
      <Notice>
        현재 호칭은 앱을 종료하면 초기화되며, Mock 응답에는 반영되지 않습니다. 프로필 이미지 등 추가 항목은 이후 단계에서 구현됩니다.
      </Notice>
    </SubScreen>
  );
}
