import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

// 결정적 의사난수로 별 위치 생성 (렌더마다 동일)
const STARS = Array.from({ length: 36 }, (_, i) => {
  const r = (n: number) => {
    const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return { left: `${r(1) * 100}%` as const, top: `${r(2) * 100}%` as const, size: 1 + r(3) * 1.8, opacity: 0.15 + r(4) * 0.45 };
});

export const Starfield = memo(function Starfield() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {STARS.map((s, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            borderRadius: s.size,
            backgroundColor: '#DDE2FF',
            opacity: s.opacity,
          }}
        />
      ))}
    </View>
  );
});
