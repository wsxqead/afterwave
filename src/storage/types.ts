import type { ChatMessage, Conversation, ViewMode } from '@/types';

/**
 * 저장 데이터 스키마 버전. 저장 구조가 바뀔 때만 올리고, 이전 버전에서 올리는 마이그레이션을 각 드라이버에 추가한다.
 * 백업 파일에도 같은 값이 기록된다.
 */
export const SCHEMA_VERSION = 1;

export type ThemeMode = 'system' | 'light' | 'dark';

/** 사용자 프로필 */
export interface ProfileData {
  nickname: string;
}

/** 앱 설정 (화면·대화 환경·개발자 진단) */
export interface AppSettingsData {
  defaultMode: ViewMode;
  themeMode: ThemeMode;
  featuredId: string | null;
  devDiagnostics: boolean;
}

/**
 * 저장·백업 대상 전체. 캐릭터 프로필·이미지·대화 패턴 같은 정적 콘텐츠는 포함하지 않는다.
 * 향후 기억·로어북은 별도 테이블/필드를 추가하고 SCHEMA_VERSION을 올려 확장한다(docs/04).
 */
export interface Snapshot {
  profile: ProfileData;
  settings: AppSettingsData;
  conversations: Conversation[];
  /** 대화방 id → 시간순 메시지 */
  messages: Record<string, ChatMessage[]>;
}

/** 저장소에서 읽은 결과. 비어 있는(처음 실행) 저장소는 profile/settings가 null이다. */
export interface LoadResult {
  profile: ProfileData | null;
  settings: AppSettingsData | null;
  conversations: Conversation[];
  messages: Record<string, ChatMessage[]>;
}

export type WriteOp =
  | { t: 'profile'; value: ProfileData }
  | { t: 'settings'; value: AppSettingsData }
  | { t: 'putConversation'; conversation: Conversation }
  /** 대화방과 그 메시지를 함께 삭제 */
  | { t: 'deleteConversation'; id: string }
  /** seq = 대화방 안에서의 순서(배열 위치) */
  | { t: 'putMessage'; message: ChatMessage; seq: number }
  | { t: 'deleteMessages'; ids: string[] }
  /** 모든 대화방·메시지 삭제 (프로필·설정은 유지) */
  | { t: 'clearConversations' };

export interface StorageStats {
  conversations: number;
  direct: number;
  group: number;
  messages: number;
  /** 확인 가능한 경우의 사용량(바이트). 웹은 브라우저 추정치(origin 전체), Android는 DB 크기. */
  usedBytes: number | null;
  quotaBytes: number | null;
}

export type StorageKind = 'sqlite' | 'indexeddb' | 'memory';

/** 플랫폼별 저장소 구현이 따르는 공통 인터페이스. 상위 코드는 이것만 사용한다. */
export interface StorageDriver {
  readonly kind: StorageKind;
  /** 연결·스키마 생성/마이그레이션. 저장된 스키마가 이 앱보다 새로우면 데이터를 건드리지 않고 UnsupportedSchemaError를 던진다. */
  open(): Promise<void>;
  load(): Promise<LoadResult>;
  /** 여러 쓰기를 하나의 트랜잭션으로 적용(전부 성공하거나 전부 취소) */
  apply(ops: WriteOp[]): Promise<void>;
  /** 모든 데이터를 이 스냅샷으로 원자적으로 교체 */
  replaceAll(snapshot: Snapshot): Promise<void>;
  /** 프로필·설정·대화를 모두 삭제 */
  clearAll(): Promise<void>;
  stats(): Promise<StorageStats>;
  close(): Promise<void>;
}

export class UnsupportedSchemaError extends Error {
  constructor(public readonly found: number) {
    super(`저장된 데이터 버전(${found})이 이 앱이 지원하는 버전(${SCHEMA_VERSION})보다 새롭습니다.`);
    this.name = 'UnsupportedSchemaError';
  }
}
