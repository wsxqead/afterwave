import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme/tokens';
import { Starfield } from './Starfield';

interface Props {
  children: ReactNode;
  /** 하단 safe area 적용 여부 (탭 화면은 탭바가 처리하므로 false) */
  bottomInset?: boolean;
  tint?: string;
  style?: ViewStyle;
}

export function Screen({ children, bottomInset = true, tint, style }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, style]}>
      <LinearGradient colors={[colors.bgDeep, colors.bg, tint ?? '#17143A']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <Starfield />
      <View
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingBottom: bottomInset ? insets.bottom : 0,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg } });
