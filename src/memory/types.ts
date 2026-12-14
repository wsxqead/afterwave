/**
 * 사용자 기억 모델(Phase 4). 정적 원작 지식(로어북·캐릭터 설정)과 분리된, 사용자 대화로 생기는 **동적** 데이터만 다룬다.
 * 자유 메모가 아니라 종류(kind)·주제(subject)·값(value)으로 구조화해 엔진이 검색·활용한다.
 */
export type MemoryKind =
  | 'name' // 이름
  | 'nickname' // 불러 주었으면 하는 호칭
  | 'birthday'
  | 'like'
  | 'dislike'
  | 'hobby'
  | 'interest'
  | 'job'
  | 'school'
  | 'schedule' // 날짜가 있는 일정(시험·약속·면접·발표 …)
  | 'plan' // 여행·방문·하기로 한 일
  | 'note'; // 사용자가 "기억해 줘"라고 직접 요청한 사실

export const MEMORY_KINDS: readonly MemoryKind[] = ['name', 'nickname', 'birthday', 'like', 'dislike', 'hobby', 'interest', 'job', 'school', 'schedule', 'plan', 'note'];

export const KIND_LABEL: Record<MemoryKind, string> = {
  name: '이름',
  nickname: '호칭',
  birthday: '생일',
  like: '좋아하는 것',
  dislike: '싫어하는 것',
  hobby: '취미',
  interest: '관심사',
  job: '직업',
  school: '학교',
  schedule: '일정',
  plan: '계획',
  note: '메모',
};

/** 한 사람(캐릭터와 무관)에게 하나만 있는 종류. 값이 충돌하면 덮어쓰지 않고 확인한다. */
export const SINGLETON_KINDS: ReadonlySet<MemoryKind> = new Set(['name', 'nickname', 'birthday', 'job', 'school']);

/**
 * 기억의 공개 범위
 * - user: 모든 캐릭터가 아는 사용자 공통 정보(이름·호칭, 사용자가 직접 공통으로 등록한 것)
 * - character: 특정 캐릭터와의 **개인 대화**에서만 쓰는 정보(다른 캐릭터·단체방에서는 쓰지 않는다)
 * - conversation: 특정 대화방(단체방)에서만 쓰는 정보
 */
export type MemoryScope = 'user' | 'character' | 'conversation';

/** auto: 규칙으로 자동 추출 / request: 사용자가 "기억해 줘"라고 요청 / manual: 기억 관리 화면에서 직접 입력 */
export type MemorySource = 'auto' | 'request' | 'manual';

export interface MemoryDate {
  /** 날짜 표현 원문("내일", "다음 주", "5월 10일") */
  label: string;
  /** 해당 날짜(하루 단위, 현지 시각 0시)의 ms. 계산할 수 없는 표현(예: "주말")은 가장 이른 날 */
  at?: number;
  month?: number;
  day?: number;
}

export interface Memory {
  id: string;
  kind: MemoryKind;
  /** 검색 주제: 좋아하는 것이면 대상("커피"), 일정이면 사건("시험"), 생일이면 "생일" */
  subject: string;
  /** 표시·응답용 값(생일이면 "5월 10일", 일정이면 "시험"). 보통 subject와 같다 */
  value: string;
  /** 음식·음료·장소 같은 보조 분류 */
  category?: string;
  scope: MemoryScope;
  /** scope === 'character' 이면 소유 캐릭터 */
  characterId?: string;
  /** scope === 'conversation' 이면 해당 대화방 */
  conversationId?: string;
  source: MemorySource;
  /** 원본 사용자 메시지·대화방. 대화가 삭제되면 sourceMessageId는 지워지고 sourceDeleted가 켜진다 */
  sourceMessageId?: string;
  sourceConversationId?: string;
  sourceDeleted?: boolean;
  /** 0~1. 규칙의 확신도(직접 입력·요청은 1) */
  confidence: number;
  /** 1(낮음)~3(높음) */
  importance: number;
  createdAt: number;
  updatedAt: number;
  lastUsedAt?: number;
  /** 사용자가 기억 관리 화면에서 직접 수정했는가 */
  edited?: boolean;
  /** 일정·생일 날짜 */
  date?: MemoryDate;
  /** 예전 취향("예전엔 좋아했는데 지금은 아님"). 응답에는 쓰지 않는다 */
  past?: boolean;
  /** 정정 전 값(정정 이력 한 단계) */
  previousValue?: string;
}

export type MemoryEvent =
  | { type: 'saved'; memory: Memory }
  | { type: 'updated'; memory: Memory; before: Memory; reason: 'correct' | 'past' }
  | { type: 'duplicate'; memory: Memory }
  | { type: 'forgotten'; memory: Memory }
  | { type: 'forget-ambiguous'; candidates: Memory[] }
  | { type: 'forget-none' }
  | { type: 'confirm-ask'; memory: Memory; newValue: string }
  | { type: 'confirm-applied'; memory: Memory }
  | { type: 'confirm-declined'; memory: Memory }
  | { type: 'remember-ok'; memory: Memory }
  | { type: 'remember-empty' }
  | { type: 'refused'; reason: 'secret' }
  | { type: 'skipped'; reason: 'sensitive' | 'autosave-off'; kind: MemoryKind }
  | { type: 'query'; query: RecallQuery; found: Memory[] };

export type RecallQuery =
  | { kind: MemoryKind }
  | { kind: 'all' }
  | { kind: 'recent' }
  | { kind: 'likes' } // 좋아하는 것 전체(like + 취향 질문)
  | { kind: 'dislikes' }
  /** "이사 얘기 기억해?"처럼 단어로 찾는 조회 */
  | { kind: 'term'; term: string };

/** 확인 대기 중인 값 변경(메모리상에만 있고 3턴이 지나면 사라진다) */
export interface PendingConfirm {
  memoryId: string;
  newValue: string;
  newDate?: MemoryDate;
  newKind?: MemoryKind;
  conversationId: string;
  /** 남은 사용자 발화 수 */
  turnsLeft: number;
}
