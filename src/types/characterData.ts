import type { Emotion } from './index';

/**
 * 캐릭터 데이터 스키마 초안 (Phase 1). 아직 앱 코드에서 사용하지 않는다.
 * 확정 전까지는 docs/07-research-workflow.md 와 함께 갱신하며, Phase 3 검증 스크립트(scripts/)의 기준이 된다.
 */

/** 출처 신뢰 태그. 연구 문서 표기 규칙과 동일. */
export type Provenance = 'official' | 'source' | 'fan' | 'ai' | 'fictional' | 'unknown';

/** 값 하나에 대한 출처 정보. 모든 서술 데이터는 이를 동반한다. */
export interface Sourced<T> {
  /** 분석 전이면 null — 임의로 채우지 않는다 */
  value: T | null;
  provenance: Provenance;
  /** research.md §14 출처 ID (예: "S03"). official/source 는 1개 이상 필수 */
  sourceIds: string[];
}

export interface CharacterProfile {
  schemaVersion: 1;
  /** 디렉터리명 = id. 공식 명칭 확인 전에는 provisional */
  id: string;
  idStatus: 'provisional' | 'confirmed';
  names: {
    ko: Sourced<string>;
    en: Sourced<string>;
    zh: Sourced<string>;
    aliases: Sourced<string[]>;
  };
  /** 적용 원작 시점. 사용자와 합의 전에는 value null */
  storyCutoff: Sourced<string>;
  identity: Sourced<string>;
  personality: Sourced<string[]>;
  values: Sourced<string[]>;
  emotions: Partial<Record<Emotion, Sourced<string>>>;
  interests: { likes: Sourced<string[]>; dislikes: Sourced<string[]> };
  knowledge: { knows: Sourced<string[]>; doesNotKnow: Sourced<string[]> };
  /** 성격 붕괴 방지 기준 */
  boundaries: Sourced<string[]>;
  researchStatus: 'pending' | 'researching' | 'verified';
}

export interface SpeechStyle {
  schemaVersion: 1;
  characterId: string;
  register: Sourced<'formal' | 'informal' | 'mixed'>;
  /** 문장 길이·리듬 등 서술 */
  tone: Sourced<string>;
  /** 호칭표: 대상 id(또는 'user') → 호칭 */
  addressing: Record<string, Sourced<string>>;
  verbalTics: Sourced<string[]>;
  forbidden: Sourced<string[]>;
}

export interface Relationship {
  /** 상대 캐릭터 id 또는 비등록 인물명 */
  targetId: string;
  /** 원작에서의 관계. 교류 없으면 value null + 설명은 note */
  canon: Sourced<string>;
  /** 서로 아는가 */
  acquainted: 'yes' | 'no' | 'unknown';
  /** 상대 호칭·태도 */
  attitude: Sourced<string>;
  /** Afterwave 가상 교류 설정 (원작 사실과 분리) */
  fictional: Sourced<string>;
  note?: string;
}

export interface LorebookEntry {
  id: string;
  /** 발동 키워드 */
  keys: string[];
  /** 새로 쓴 설명. 원작 문장 복제 금지 */
  content: string;
  provenance: Provenance;
  sourceIds: string[];
  /** 이 시점 이후 사건이면 스포일러 경계 */
  afterCutoff: boolean;
}

export type ReviewStatus = 'draft' | 'sample-reviewed' | 'approved' | 'rejected';

export type PatternCategory =
  | 'greeting'
  | 'daily-time'
  | 'daily'
  | 'interest'
  | 'life'
  | 'emotion'
  | 'comfort'
  | 'praise-thanks'
  | 'joke'
  | 'self'
  | 'lore'
  | 'others'
  | 'relationship'
  | 'followup'
  | 'fallback';

/** 대화 패턴 1개 = 사용자 의도 1개 (입력 표현·응답 변형은 중복 집계하지 않는다). docs/02 「패턴 데이터 단위」 */
export interface DialoguePattern {
  id: string; // 예: "aemeath.greeting.001"
  characterId: string;
  category: PatternCategory;
  intent: string;
  /** 같은 의도의 입력 표현 예시 */
  inputExamples: string[];
  keywords: string[];
  excludeKeywords: string[];
  /** 적용·문맥 조건 (엔진 Phase 4에서 형식 확정 전까지 자유 문자열) */
  conditions: string[];
  /** `for`: 매칭 실패(fallback) 패턴에서만 쓰는 선택 태그. 실패 종류(correction·lore·followup·char·emotion)에 맞는 후보를 우선 고른다. 태그가 없는 후보는 기본 후보. */
  responses: { text: string; emotion: Emotion; for?: string[] }[];
  followUpTopics: string[];
  /** 기억 저장 조건·상태 변경 (Phase 5 전까지 비워 둠) */
  memoryRule: string | null;
  scope: { direct: boolean; group: boolean };
  /** 근거가 되는 research.md 항목/출처 ID */
  basis: string[];
  review: ReviewStatus;
  reviewNote?: string;
}

export interface AssetRecord {
  id: string;
  kind: 'portrait' | 'emotion' | 'background' | 'icon' | 'other';
  uri: string | null;
  origin: 'official' | 'fan-art' | 'self-made' | 'placeholder';
  /** 이용 조건 확인 전에는 'unchecked' — 이 경우 저장소에 포함하지 않는다 */
  license: 'unchecked' | 'permitted' | 'not-permitted';
  sourceUrl: string | null;
  checkedAt: string | null;
}
