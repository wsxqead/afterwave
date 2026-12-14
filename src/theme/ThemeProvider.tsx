import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { useSettings, type ThemeMode } from '@/stores/settings';
import type { Character } from '@/types';
import { paletteFor, type Palette, type Scheme } from './colors';
import { characterTheme, type ResolvedCharacterTheme } from './characterTheme';

export interface Theme {
  /** 사용자가 고른 모드(system/light/dark) */
  mode: ThemeMode;
  /** 실제 적용 중인 모드 */
  scheme: Scheme;
  isDark: boolean;
  c: Palette;
}

const ThemeContext = createContext<Theme | null>(null);

/** 시스템 설정 또는 사용자가 고른 모드를 앱 전체에 적용한다. 모드가 바뀌어도 화면은 그대로 유지된 채 색만 바뀐다. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const mode = useSettings((s) => s.themeMode);
  const system = useColorScheme();
  const scheme: Scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  const value = useMemo<Theme>(() => ({ mode, scheme, isDark: scheme === 'dark', c: paletteFor(scheme) }), [mode, scheme]);
  useEffect(() => {
    // 네이티브 루트 뷰 배경(키보드·전환 시 비치는 색). 웹은 WebFrame이 처리한다.
    if (Platform.OS !== 'web') SystemUI.setBackgroundColorAsync(value.c.bg).catch(() => undefined);
  }, [value.c.bg]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const t = useContext(ThemeContext);
  if (!t) throw new Error('ThemeProvider 안에서만 useTheme을 쓸 수 있습니다.');
  return t;
}

/** 테마가 바뀔 때만 다시 만들어지는 StyleSheet. `useStyles((t) => ({ box: { backgroundColor: t.c.bg } }))` */
export function useStyles<T>(factory: (t: Theme) => T): T {
  const t = useTheme();
  // factory는 모듈 상수로 넘기는 것을 전제로 한다(렌더마다 새로 만들면 매번 재계산된다)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => factory(t), [t]);
}

/** 캐릭터 테마(현재 모드에 맞게 보정됨) */
export function useCharacterTheme(ch: Character | undefined): ResolvedCharacterTheme {
  const { scheme } = useTheme();
  const id = ch?.id;
  return useMemo(() => characterTheme(ch, scheme), [id, scheme]); // eslint-disable-line react-hooks/exhaustive-deps
}
