import { SubScreen } from '@/components/SubScreen';
import { Notice } from '@/components/Notice';

export default function Memory() {
  return (
    <SubScreen title="기억 관리">
      <Notice>장기 기억 시스템은 아직 구현되지 않았어요. 대화는 앱이 실행되는 동안만 메모리에 유지되고, 캐릭터는 내용을 기억하지 않아요.</Notice>
    </SubScreen>
  );
}
