import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { type Character } from '@/types';
import { useCharacterTheme } from '@/theme/ThemeProvider';
import { getAvatarSource } from '@/features/assets';

interface Props {
  character: Character;
  size?: number;
  square?: boolean;
  /** 선택·발화 중 표시(캐릭터 포인트색 테두리) */
  ring?: boolean;
}

/** 프로필 이미지. local-assets portrait → 없으면 캐릭터 색 바탕의 이니셜. */
export function Avatar({ character, size = 44, square, ring }: Props) {
  const th = useCharacterTheme(character);
  const local = getAvatarSource(character.id);
  const r = square ? size * 0.22 : size / 2;
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: r, overflow: 'hidden', backgroundColor: th.background },
        ring && { borderWidth: 2, borderColor: th.fill },
      ]}
    >
      {local ? (
        <Image source={local} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
      ) : (
        <View style={styles.center}>
          <Text style={{ color: th.accent, fontWeight: '600', fontSize: size * 0.42 }}>{character.nameKo.slice(0, 1)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
