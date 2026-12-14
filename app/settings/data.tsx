import { confirmDestructive } from '@/utils/confirm';
import { SubScreen } from '@/components/SubScreen';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { Notice } from '@/components/Notice';
import { useChat } from '@/stores/chat';

export default function Data() {
  const count = useChat((s) => Object.keys(s.conversations).length);
  const confirm = () =>
    confirmDestructive('모든 대화를 지울까요?', '이 앱에 있는 모든 대화가 삭제되며 되돌릴 수 없습니다.', '삭제', () => useChat.getState().clearAll());
  return (
    <SubScreen title="데이터 관리">
      <Section title="대화 데이터" footer="대화방은 앱이 실행되는 동안에만 메모리에 보관돼요.">
        <ListRow title="대화방" value={`${count}개`} />
        <ListRow title="모든 대화 지우기" danger onPress={count === 0 ? undefined : confirm} />
      </Section>
      <Notice>내보내기, 백업, 기기 간 동기화, 영구 저장(SQLite)은 아직 구현되지 않았어요.</Notice>
    </SubScreen>
  );
}
