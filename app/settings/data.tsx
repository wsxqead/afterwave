import { Text } from 'react-native';
import { confirmDestructive } from '@/utils/confirm';
import { SubScreen } from '@/components/SubScreen';
import { GlassCard } from '@/components/GlassCard';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { useChat } from '@/stores/chat';
import { type as t } from '@/theme/tokens';

export default function Data() {
  const count = useChat((s) => Object.keys(s.conversations).length);
  const confirm = () =>
    confirmDestructive('모든 대화를 지울까요?', '이 앱에 있는 모든 Mock 대화가 삭제되며 되돌릴 수 없습니다.', '삭제', () =>
      useChat.getState().clearAll(),
    );
  return (
    <SubScreen title="데이터 관리">
      <GlassCard style={{ gap: 10 }}>
        <Text style={t.h2}>대화 데이터</Text>
        <Text style={t.dim}>현재 대화방 {count}개 · 앱 실행 중에만 메모리에 보관됩니다.</Text>
        <Button variant="danger" label="모든 대화 지우기" disabled={count === 0} onPress={confirm} />
      </GlassCard>
      <Notice>내보내기, 백업, 기기 간 동기화, 영구 저장(SQLite)은 아직 구현되지 않았습니다.</Notice>
    </SubScreen>
  );
}
