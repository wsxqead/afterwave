import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type Character } from '@/types';
import { characterTheme } from '@/theme/characterTheme';
import { getAvatarSource } from '@/features/assets';

interface Props {
  character: Character;
  size?: number;
  square?: boolean;
  ring?: boolean;
}

/** 프로필 이미지. local-assets 이미지 → character.image.uri → 없으면 속성 색상 기반 placeholder를 표시한다. */
export function Avatar({ character, size = 48, square, ring }: Props) {
  const th = characterTheme(character);
  const local = getAvatarSource(character.id);
  const r = square ? size * 0.16 : size / 2;
  return (
    <View style={[{ width: size, height: size, borderRadius: r, overflow: 'hidden' }, ring && { borderWidth: 2, borderColor: th.accent }]}>
      {local ? (
        <Image source={local} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : character.image.uri ? (
        <Image source={{ uri: character.image.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <LinearGradient colors={[th.accent, th.background]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={styles.center}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.42, opacity: 0.92 }}>{character.nameKo.slice(0, 1)}</Text>
        </LinearGradient>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
