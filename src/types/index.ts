export type Element = 'aero' | 'electro' | 'fusion' | 'havoc' | 'spectro' | 'glacio';

/** 개발 사이클. 1 = 초기 5명(v0.5), 2 = 확장 5명(v1.0) */
export type ReleaseCycle = 1 | 2;

/** active: 앱에서 이용 가능, planned: 데이터만 등록되고 이용 불가 */
export type Availability = 'active' | 'planned';

/** 원작 자료 연구 상태 (Phase 1에서 갱신). 성격·말투 등 상세 설정은 pending에서는 비어 있어야 한다. */
export type ResearchStatus = 'pending' | 'researching' | 'verified';

/**
 * 이름·속성 등 기본 등록 정보의 검증 수준.
 * - unconfirmed: 근거 불충분 (공식 확인 전 사용 금지에 가까운 추정)
 * - search-summary: 검색 결과 요약/목록 기반 확인 (공식 자료로 재검증 필요)
 * - verified: 공식 자료로 확인됨
 */
export type VerificationStatus = 'unconfirmed' | 'search-summary' | 'verified';

export type Emotion = 'neutral' | 'happy' | 'smile' | 'surprised' | 'sad' | 'worried' | 'serious' | 'embarrassed' | 'angry' | 'thoughtful';

export interface CharacterImage {
  /** placeholder: 교체 가능한 임시 이미지, licensed: 이용 조건이 확인된 이미지 */
  status: 'placeholder' | 'licensed';
  uri: string | null;
  source: string | null;
}

export interface Character {
  id: string;
  nameKo: string;
  nameEn: string;
  element: Element;
  releaseCycle: ReleaseCycle;
  availability: Availability;
  researchStatus: ResearchStatus;
  /** nameEn·element의 검증 수준 */
  verification: VerificationStatus;
  /** 원작 분석 전에는 null. 임의 작성 금지. */
  summary: string | null;
  image: CharacterImage;
}

/** 캐릭터별 테마 (Phase 2 이후 characters/{id}/theme.json 으로 확장) */
export interface CharacterTheme {
  /** 대표 색상 */
  accent: string;
  /** 보조 색상 */
  secondary: string;
  /** 화면 배경색 */
  background: string;
  /** 캐릭터 말풍선 색상 */
  bubble: string;
  /** 배경/대표 이미지 참조 (미확보 시 null) */
  imageRef: string | null;
  /** 감정별 이미지 참조. 없으면 기본 이미지 사용 */
  emotionImages: Partial<Record<Emotion, string>>;
}

export type ConversationKind = 'direct' | 'group';

/** 대화 화면 모드: 메신저(말풍선) / 비주얼(캐릭터 이미지와 대사창) */
export type ViewMode = 'messenger' | 'visual';

/** 대화방별 설정. 값이 없으면 앱 기본 설정을 따른다. */
export interface ConversationSettings {
  viewMode?: ViewMode;
}

export interface Conversation {
  id: string;
  kind: ConversationKind;
  title: string;
  participantIds: string[];
  createdAt: number;
  updatedAt: number;
  settings?: ConversationSettings;
}

/** 오프라인 패턴 엔진이 응답을 고른 이유 (개발 진단용, 일반 화면에는 표시하지 않는다) */
export interface DialogueDebug {
  engine: 'offline-patterns';
  /** 매칭된 패턴 ID (폴백이면 폴백 패턴 ID) */
  patternId: string | null;
  intent: string | null;
  score: number;
  threshold: number;
  /** 선택된 응답 후보 ID: `{patternId}#{번호}` */
  responseId: string | null;
  emotion: Emotion;
  /** 임계값 미달 등으로 매칭에 실패해 폴백/문맥 응답을 쓴 경우 true */
  matchFailed: boolean;
  reason: 'match' | 'fallback-low-score' | 'fallback-question' | 'fallback-negated';
  /** 직전 응답·답변 유형 같은 문맥 조건이 선택에 쓰였는지 */
  usedContext: boolean;
  /** 복합 문장에서 기준으로 삼은 절(없으면 문장 전체) */
  focus: string | null;
  normalized: string;
  /** 상위 후보 (최대 3개) */
  candidates: { patternId: string; score: number }[];
  notes: string[];
  /** 기억·문맥 진단(개발자 진단 모드에서만 표시) */
  memory?: {
    topic: string | null;
    /** 생략·지시어를 문맥으로 풀어쓴 문장 */
    resolved: string | null;
    events: string[];
    /** 응답에 실제로 쓴 기억 */
    used: string[];
    lore: string | null;
    notes: string[];
  };
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'character';
  /** character: 발언자, user: 지목한 캐릭터(없으면 undefined) */
  characterId?: string;
  text: string;
  emotion?: Emotion;
  createdAt: number;
  /** Mock 엔진의 응답이면 true. 원작 재현 결과가 아니다. */
  mock: boolean;
  /** 오프라인 패턴 엔진이 사용한 패턴 ID (초안 패턴이면 검수 전 응답) */
  patternId?: string;
  /** 개발 진단 정보 (오프라인 패턴 엔진 응답에만 존재) */
  debug?: DialogueDebug;
}
