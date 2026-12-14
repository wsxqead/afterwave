import { SubScreen } from '@/components/SubScreen';
import { Notice } from '@/components/Notice';

export default function Memory() {
  return (
    <SubScreen title="기억 관리">
      <Notice>장기 기억 시스템은 아직 구현되지 않았어요. 대화 기록은 이 기기에 저장되지만, 캐릭터는 아직 대화 내용을 기억하지 못해요.</Notice>
    </SubScreen>
  );
}
