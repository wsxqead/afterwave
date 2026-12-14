import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type Character } from '@/types';
import { characterTheme } from '@/theme/characterTheme';

/** 대표 이미지 영역(배너/상세/비주얼 모드). 이미지 미확보 시 placeholder. */
export function CharacterArt({ character, style, label = true }: { character: Character; style?: ViewStyle; label?: boolean }) {
  const th = characterTheme(character);
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: th.background }, style]}>
      {character.image.uri ? (
        <Image source={{ uri: character.image.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <>
          <LinearGradient
            colors={[th.background, th.accent + '55', th.background]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.orb, { backgroundColor: th.accent + '33' }]} />
          <View style={styles.center}>
            <Text style={{ fontSize: 96, fontWeight: '800', color: '#fff', opacity: 0.18 }}>{character.nameKo.slice(0, 1)}</Text>
            {label ? <Text style={styles.tag}>이미지 미확보 · placeholder</Text> : null}
          </View>
        </>
      )}
      <LinearGradient colors={['transparent', 'rgba(7,8,23,0.85)']} style={styles.fade} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute', width: 240, height: 240, borderRadius: 120, right: -60, top: -60 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  tag: { color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 4 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
});
