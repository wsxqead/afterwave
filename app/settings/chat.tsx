import { Pressable, Text } from 'react-native';
import { SubScreen } from '@/components/SubScreen';
import { GlassCard } from '@/components/GlassCard';
import { Notice } from '@/components/Notice';
import { useSettings, type ViewMode } from '@/stores/settings';
import { colors, radius, touch, type as t } from '@/theme/tokens';

const OPTIONS: [ViewMode, string, string][] = [
  ['messenger', '메신저 모드', '말풍선 중심의 일반적인 대화 화면'],
  ['visual', '비주얼 모드', '캐릭터 이미지와 대사창 중심 화면'],
];

export default function ChatSettings() {
  const mode = useSettings((s) => s.defaultMode);
  const diag = useSettings((s) => s.devDiagnostics);
  return (
    <SubScreen title="대화 환경 설정">
      <GlassCard style={{ gap: 10 }}>
        <Text style={t.h2}>기본 대화 화면</Text>
        <Text style={t.dim}>대화방을 열 때 처음 보이는 모드입니다. 대화방 안에서 언제든 전환할 수 있고 메시지는 공유됩니다.</Text>
        {OPTIONS.map(([k, title, sub]) => (
          <Pressable
            key={k}
            accessibilityRole="radio"
            accessibilityState={{ selected: mode === k }}
            onPress={() => useSettings.getState().setDefaultMode(k)}
            style={{
              minHeight: touch + 12,
              borderRadius: radius.md,
              padding: 14,
              borderWidth: 1,
              borderColor: mode === k ? colors.lavender : colors.border,
              backgroundColor: mode === k ? 'rgba(185,168,255,0.12)' : 'transparent',
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '700' }}>{title}</Text>
            <Text style={t.dim}>{sub}</Text>
          </Pressable>
        ))}
      </GlassCard>
      {__DEV__ ? (
        <GlassCard style={{ gap: 10 }}>
          <Text style={t.h2}>개발자 진단 표시</Text>
          <Text style={t.dim}>
            개발 서버에서만 보입니다. 켜면 대화에 매칭된 패턴 ID·의도·점수·응답 후보·감정·실패 여부가 작게 표시됩니다.
          </Text>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="개발자 진단 표시"
            accessibilityState={{ checked: diag }}
            onPress={() => useSettings.getState().setDevDiagnostics(!diag)}
            style={{
              minHeight: touch,
              borderRadius: radius.md,
              padding: 12,
              borderWidth: 1,
              borderColor: diag ? colors.lavender : colors.border,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '700' }}>{diag ? '켜짐' : '꺼짐'}</Text>
          </Pressable>
        </GlassCard>
      ) : null}
      <Notice>글자 크기, 응답 속도, 단체방 발언 방식 등 추가 환경 설정은 아직 구현되지 않았습니다.</Notice>
    </SubScreen>
  );
}
