import { Modal, Pressable, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import type { ChatMessage, Character } from '@/types';
import { fontSize, fontWeight } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Messenger } from './Messenger';

/** 비주얼 모드에서 이전 대화를 확인하는 하단 시트(읽기 전용 메신저 목록) */
export function HistorySheet({ visible, onClose, messages, isGroup, participants }: { visible: boolean; onClose: () => void; messages: ChatMessage[]; isGroup: boolean; participants: Character[] }) {
  const { c } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' }}>
        <Pressable accessibilityLabel="닫기" onPress={onClose} style={{ flex: 1 }} />
        <View style={{ height: '72%', backgroundColor: c.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden', width: '100%', maxWidth: 520, alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, minHeight: 52, borderBottomWidth: 1, borderBottomColor: c.divider }}>
            <Text style={{ color: c.text, fontSize: fontSize.lead, fontWeight: fontWeight.semibold }}>이전 대화</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="이전 대화 닫기" onPress={onClose} hitSlop={10}>
              <X size={22} color={c.text} />
            </Pressable>
          </View>
          <Messenger messages={messages} typing={[]} isGroup={isGroup} participants={participants} hasContent canRegenerate={false} onRegenerate={() => undefined} readOnly />
        </View>
      </View>
    </Modal>
  );
}
