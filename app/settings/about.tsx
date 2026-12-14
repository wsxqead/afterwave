import { Text, View } from 'react-native';
import { APP_NAME, APP_NAME_KO, APP_VERSION } from '@/constants';
import { SubScreen } from '@/components/SubScreen';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { Notice } from '@/components/Notice';
import { fontSize, fontWeight } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function About() {
  const { c } = useTheme();
  return (
    <SubScreen title="앱 정보">
      <View style={{ alignItems: 'center', gap: 4, paddingVertical: 12 }}>
        <Text style={{ color: c.text, fontSize: fontSize.display, fontWeight: fontWeight.semibold, letterSpacing: 0.6 }}>{APP_NAME}</Text>
        <Text style={{ color: c.textDim, fontSize: fontSize.small }}>{APP_NAME_KO}</Text>
      </View>
      <Section>
        <ListRow title="버전" value={`v${APP_VERSION}`} />
        <ListRow title="구분" value="개인 취미용 · 비상업" />
      </Section>
      <Notice title="비공식 팬 프로젝트">
        명조: 워더링 웨이브의 캐릭터를 즐기기 위한 개인 취미용 비상업 앱입니다. 공식 서비스와 관련이 없으며, 원작의 권리는 각 권리자에게 있습니다.
      </Notice>
    </SubScreen>
  );
}
