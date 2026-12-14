import type { ChatMessage, Conversation, ViewMode } from '@/types';
import type { Memory } from '@/memory/types';

/**
 * 저장 데이터 스키마 버전. 저장 구조가 바뀔 때만 올리고, 이전 버전에서 올리는 마이그레이션을 각 드라이버에 추가한다.
 * 백업 파일에도 같은 값이 기록된다.
 */
export const SCHEMA_VERSION = 2;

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
  /** 대화에서 사용자 정보를 자동으로 기억할지(명시적인 "기억해 줘" 요청은 항상 저장) */
  memoryAutoSave: boolean;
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
  /** 사용자 기억(v2). 정적 로어북·캐릭터 설정은 포함하지 않는다 */
  memories: Memory[];
}

/** 저장소에서 읽은 결과. 비어 있는(처음 실행) 저장소는 profile/settings가 null이다. */
export interface LoadResult {
  profile: ProfileData | null;
  settings: AppSettingsData | null;
  conversations: Conversation[];
  messages: Record<string, ChatMessage[]>;
  memories: Memory[];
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
  /** 모든 대화방·메시지 삭제. 대화방 범위 기억은 삭제, 나머지 기억은 원본 참조만 정리(lifecycle.ts) */
  | { t: 'clearConversations' }
  | { t: 'putMemory'; memory: Memory }
  | { t: 'deleteMemories'; ids: string[] }
  | { t: 'clearMemories' };

export interface StorageStats {
  conversations: number;
  direct: number;
  group: number;
  messages: number;
  memories: number;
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
