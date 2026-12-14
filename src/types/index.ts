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

export interface Conversation {
  id: string;
  kind: ConversationKind;
  title: string;
  participantIds: string[];
  createdAt: number;
  updatedAt: number;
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
  /** Phase 0의 캐릭터 응답은 모두 mock. 원작 재현 결과가 아니다. */
  mock: boolean;
}
