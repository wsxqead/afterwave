import { Modal, Pressable, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import type { Character } from '@/types';
import type { ArtVariant } from '@/features/assets';
import { useCharacterTheme, useTheme } from '@/theme/ThemeProvider';
import { ArtFigure } from './ArtFigure';

/** 일러스트 확대 보기(모달). 원본 비율을 유지하고 캐릭터 영역 기준으로 표시한다. */
export function ArtViewer({ character, variant, label, onClose }: { character: Character; variant: ArtVariant | null; label: string; onClose: () => void }) {
  const { c } = useTheme();
  const th = useCharacterTheme(character);
  return (
    <Modal visible={variant !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 16 }}>
        <Pressable accessibilityLabel="닫기" onPress={onClose} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <View style={{ backgroundColor: th.background, borderRadius: 18, overflow: 'hidden', maxHeight: '88%', alignSelf: 'center', width: '100%', maxWidth: 480 }}>
          {variant ? <ArtFigure characterId={character.id} variant={variant} fit="contain" anchor="center" fill={0.98} style={{ width: '100%', aspectRatio: variant === 'splash' ? 1 : 0.75 }} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 }}>
            <Text style={{ color: c.text, fontWeight: '600' }}>{`${character.nameKo} · ${label}`}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} hitSlop={10}>
              <X size={22} color={c.text} />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
