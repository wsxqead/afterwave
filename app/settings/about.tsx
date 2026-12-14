import { Text } from 'react-native';
import { APP_NAME, APP_NAME_KO, APP_VERSION, SLOGAN_EN, SLOGAN_KO } from '@/constants';
import { SubScreen } from '@/components/SubScreen';
import { GlassCard } from '@/components/GlassCard';
import { Notice } from '@/components/Notice';
import { colors, type as t } from '@/theme/tokens';

export default function About() {
  return (
    <SubScreen title="앱 정보">
      <GlassCard style={{ gap: 6 }}>
        <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800' }}>{APP_NAME}</Text>
        <Text style={t.dim}>
          {APP_NAME_KO} · v{APP_VERSION} (Phase 0)
        </Text>
        <Text style={[t.body, { marginTop: 10 }]}>{SLOGAN_EN}</Text>
        <Text style={t.dim}>{SLOGAN_KO}</Text>
      </GlassCard>
      <Notice title="비공식 팬 프로젝트">
        명조: 워더링 웨이브의 캐릭터를 즐기기 위한 개인 취미용 비상업 앱입니다. 공식 서비스와 관련이 없으며, 원작의 권리는 각 권리자에게
        있습니다.
      </Notice>
    </SubScreen>
  );
}
