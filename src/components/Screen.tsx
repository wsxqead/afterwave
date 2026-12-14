import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';

interface Props {
  children: ReactNode;
  /** 하단 safe area 적용 여부 (탭 화면은 탭바가 처리하므로 false) */
  bottomInset?: boolean;
  /** 상단 safe area 적용 여부. 이미지가 상단까지 이어지는 화면은 false */
  topInset?: boolean;
  /** 배경색 덮어쓰기 (기본: 화면 배경) */
  background?: string;
  style?: ViewStyle;
}

/** 모든 화면의 바탕. 배경 장식(별빛·그라데이션) 없이 단색 배경과 Safe Area만 처리한다. */
export function Screen({ children, bottomInset = true, topInset = true, background, style }: Props) {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  return (
    <View
      style={[
        {
          flex: 1,
          backgroundColor: background ?? c.bg,
          paddingTop: topInset ? insets.top : 0,
          paddingBottom: bottomInset ? insets.bottom : 0,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
