import { SubScreen } from '@/components/SubScreen';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { Notice } from '@/components/Notice';
import { useSettings, type ViewMode } from '@/stores/settings';

const OPTIONS: [ViewMode, string, string][] = [
  ['messenger', '메신저', '말풍선 중심의 일반적인 대화 화면'],
  ['visual', '비주얼', '캐릭터 이미지와 대사창 중심 화면'],
];

export default function ChatSettings() {
  const mode = useSettings((s) => s.defaultMode);
  return (
    <SubScreen title="대화 환경">
      <Section title="기본 대화 화면" footer="대화방을 열 때 처음 보이는 모드예요. 대화방 안에서 언제든 바꿀 수 있고 메시지는 공유돼요.">
        {OPTIONS.map(([k, title, sub]) => (
          <ListRow key={k} title={title} subtitle={sub} selected={mode === k} accessibilityRole="radio" onPress={() => useSettings.getState().setDefaultMode(k)} />
        ))}
      </Section>
      <Notice>글자 크기, 응답 속도, 단체방 발언 방식 같은 설정은 아직 구현되지 않았어요.</Notice>
    </SubScreen>
  );
}
