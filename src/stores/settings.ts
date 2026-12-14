import { create } from 'zustand';
import type { ViewMode } from '@/types';
import { DEFAULT_APP_SETTINGS, DEFAULT_PROFILE } from '@/storage/serialize';
import type { AppSettingsData, ProfileData, ThemeMode } from '@/storage/types';

/** 사용자가 이름을 정하지 않았을 때의 기본값. 대화 엔진은 이를 실제 이름으로 취급하지 않는다. */
export const DEFAULT_NICKNAME = DEFAULT_PROFILE.nickname;

export type { ViewMode, ThemeMode };

interface SettingsState extends ProfileData, AppSettingsData {
  setDevDiagnostics: (v: boolean) => void;
  setMemoryAutoSave: (v: boolean) => void;
  setNickname: (v: string) => void;
  setDefaultMode: (m: ViewMode) => void;
  setThemeMode: (m: ThemeMode) => void;
  setFeaturedId: (id: string | null) => void;
  /** 저장소에서 읽은 값·복원한 값을 반영한다. 저장 작업을 일으키지 않는다(저장은 persistence의 구독이 변경을 감지해 처리). */
  loadSettings: (profile: ProfileData, settings: AppSettingsData) => void;
}

/**
 * 프로필·앱 설정. 변경은 즉시 화면에 반영되고, 저장은 src/storage/persistence.ts가 구독으로 처리한다.
 * (홈의 대표 캐릭터 featuredId: null이면 첫 번째 활성 캐릭터, devDiagnostics: 개발용 매칭 진단 표시)
 */
export const useSettings = create<SettingsState>((set) => ({
  ...DEFAULT_PROFILE,
  ...DEFAULT_APP_SETTINGS,
  setDevDiagnostics: (devDiagnostics) => set({ devDiagnostics }),
  setMemoryAutoSave: (memoryAutoSave) => set({ memoryAutoSave }),
  setNickname: (nickname) => set({ nickname }),
  setDefaultMode: (defaultMode) => set({ defaultMode }),
  setThemeMode: (themeMode) => set({ themeMode }),
  setFeaturedId: (featuredId) => set({ featuredId }),
  loadSettings: (profile, settings) => set({ ...profile, ...settings }),
}));

/** 저장 대상 값만 추출 */
export const readPersistedSettings = (): { profile: ProfileData; settings: AppSettingsData } => {
  const s = useSettings.getState();
  return {
    profile: { nickname: s.nickname },
    settings: { defaultMode: s.defaultMode, themeMode: s.themeMode, featuredId: s.featuredId, devDiagnostics: s.devDiagnostics, memoryAutoSave: s.memoryAutoSave },
  };
};
