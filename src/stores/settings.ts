import { create } from 'zustand';

/** 사용자가 이름을 정하지 않았을 때의 기본값. 대화 엔진은 이를 실제 이름으로 취급하지 않는다. */
export const DEFAULT_NICKNAME = '여행자';

export type ViewMode = 'messenger' | 'visual';

interface SettingsState {
  nickname: string;
  defaultMode: ViewMode;
  /** 개발용: 오프라인 엔진의 매칭 진단을 대화 화면에 표시 (기본 꺼짐) */
  devDiagnostics: boolean;
  setDevDiagnostics: (v: boolean) => void;
  setNickname: (v: string) => void;
  setDefaultMode: (m: ViewMode) => void;
}

// Phase 0: 메모리에만 보관 (앱 종료 시 초기화). 영구 저장은 Phase 5.
export const useSettings = create<SettingsState>((set) => ({
  nickname: DEFAULT_NICKNAME,
  defaultMode: 'messenger',
  devDiagnostics: false,
  setDevDiagnostics: (devDiagnostics) => set({ devDiagnostics }),
  setNickname: (nickname) => set({ nickname }),
  setDefaultMode: (defaultMode) => set({ defaultMode }),
}));
