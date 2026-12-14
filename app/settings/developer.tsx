import { Switch } from 'react-native';
import { Redirect } from 'expo-router';
import { SubScreen } from '@/components/SubScreen';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { useSettings } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';

/** 개발자 도구(개발 서버 전용). 일반 설정과 분리되어 있다. */
export default function Developer() {
  const { c } = useTheme();
  const diag = useSettings((s) => s.devDiagnostics);
  const set = useSettings.getState().setDevDiagnostics;
  if (!__DEV__) return <Redirect href="/settings" />;
  return (
    <SubScreen title="개발자 도구">
      <Section title="대화 진단" footer="켜면 대화에 매칭된 패턴 ID·의도·점수·응답 후보·감정·실패 여부와 기억·문맥 진단(대화 주제, 풀어쓴 문장, 기억 이벤트, 사용한 기억, 로어북)이 작게 표시돼요. 일반 사용 화면에는 나타나지 않아요.">
        <ListRow
          title="매칭 진단 표시"
          onPress={() => set(!diag)}
          accessibilityRole="switch"
          right={<Switch accessibilityLabel="개발자 진단 표시" value={diag} onValueChange={set} trackColor={{ true: c.accent, false: c.surfaceMuted }} />}
        />
      </Section>
    </SubScreen>
  );
}
