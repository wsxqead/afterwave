import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type Character, type Emotion } from '@/types';
import { characterTheme } from '@/theme/characterTheme';
import { getArt, getBackground } from '@/features/assets';

interface Props {
  character: Character;
  style?: ViewStyle;
  label?: boolean;
  /** 비주얼 모드 등에서 감정별 이미지를 쓸 때 지정. 없는 감정은 기본 이미지로 대체된다. */
  emotion?: Emotion;
}

/** 대표 이미지 영역(배너/상세/비주얼 모드). local-assets → character.image.uri → placeholder 순. */
export function CharacterArt({ character, style, label = true, emotion }: Props) {
  const th = characterTheme(character);
  const art = getArt(character.id, emotion);
  const bg = getBackground(character.id);
  // 전신(투명 PNG 가정) 이미지는 잘리지 않게 contain, 그 외는 cover
  const fit = art?.kind === 'fullBody' ? 'contain' : 'cover';
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: th.background }, style]}>
      {bg ? <Image source={bg} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      {art ? (
        <Image
          source={art.source}
          style={StyleSheet.absoluteFill}
          contentFit={fit}
          contentPosition={fit === 'contain' ? 'bottom' : 'top'}
        />
      ) : character.image.uri ? (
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
