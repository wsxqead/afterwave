import { create } from 'zustand';

export type ViewMode = 'messenger' | 'visual';

interface SettingsState {
  nickname: string;
  defaultMode: ViewMode;
  setNickname: (v: string) => void;
  setDefaultMode: (m: ViewMode) => void;
}

// Phase 0: 메모리에만 보관 (앱 종료 시 초기화). 영구 저장은 Phase 5.
export const useSettings = create<SettingsState>((set) => ({
  nickname: '여행자',
  defaultMode: 'messenger',
  setNickname: (nickname) => set({ nickname }),
  setDefaultMode: (defaultMode) => set({ defaultMode }),
}));
