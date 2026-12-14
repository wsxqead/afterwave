import { create } from 'zustand';

/** 사용자가 이름을 정하지 않았을 때의 기본값. 대화 엔진은 이를 실제 이름으로 취급하지 않는다. */
export const DEFAULT_NICKNAME = '여행자';

export type ViewMode = 'messenger' | 'visual';
/** 화면 모드: 시스템 설정을 따르거나 라이트/다크를 직접 선택 */
export type ThemeMode = 'system' | 'light' | 'dark';

interface SettingsState {
  nickname: string;
  defaultMode: ViewMode;
  /** 화면 모드. 기본값은 시스템 설정 따르기 */
  themeMode: ThemeMode;
  /** 홈의 대표 캐릭터 id. null이면 첫 번째 활성 캐릭터 */
  featuredId: string | null;
  /** 개발용: 오프라인 엔진의 매칭 진단을 대화 화면에 표시 (기본 꺼짐) */
  devDiagnostics: boolean;
  setDevDiagnostics: (v: boolean) => void;
  setNickname: (v: string) => void;
  setDefaultMode: (m: ViewMode) => void;
  setThemeMode: (m: ThemeMode) => void;
  setFeaturedId: (id: string | null) => void;
}

// 현재는 메모리에만 보관한다(앱 종료 시 초기화). 테마 설정을 포함한 영구 저장은 Phase 5(SQLite)에서 처리한다.
export const useSettings = create<SettingsState>((set) => ({
  nickname: DEFAULT_NICKNAME,
  defaultMode: 'messenger',
  themeMode: 'system',
  featuredId: null,
  devDiagnostics: false,
  setDevDiagnostics: (devDiagnostics) => set({ devDiagnostics }),
  setNickname: (nickname) => set({ nickname }),
  setDefaultMode: (defaultMode) => set({ defaultMode }),
  setThemeMode: (themeMode) => set({ themeMode }),
  setFeaturedId: (featuredId) => set({ featuredId }),
}));
