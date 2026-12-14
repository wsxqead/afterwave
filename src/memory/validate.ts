import { getActiveCharacter } from '@/features/characters';
import { MEMORY_KINDS, type Memory, type MemoryScope, type MemorySource } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

export interface MemoryRefs {
  conversationIds: ReadonlySet<string>;
  messageIds: ReadonlySet<string>;
}

/** 백업 파일의 기억 하나를 검증해 정리된 Memory로 만든다. 문제가 있으면 오류 문구(문자열)를 돌려준다. */
export function parseMemory(raw: unknown, refs: MemoryRefs): Memory | string {
  if (!isObj(raw)) return '형식이 올바르지 않아요.';
  if (!str(raw.id, 200) || raw.id === '') return 'id가 올바르지 않아요.';
  if (!MEMORY_KINDS.includes(raw.kind as never)) return '종류가 올바르지 않아요.';
  if (!str(raw.subject, 200) || raw.subject === '' || !str(raw.value, 400) || raw.value === '') return '주제나 값이 올바르지 않아요.';
  if (raw.scope !== 'user' && raw.scope !== 'character' && raw.scope !== 'conversation') return '범위가 올바르지 않아요.';
  if (raw.source !== 'auto' && raw.source !== 'request' && raw.source !== 'manual') return '출처 종류가 올바르지 않아요.';
  if (typeof raw.confidence !== 'number' || raw.confidence < 0 || raw.confidence > 1) return '확신도가 올바르지 않아요.';
  if (typeof raw.importance !== 'number' || !Number.isInteger(raw.importance) || raw.importance < 1 || raw.importance > 3) return '중요도가 올바르지 않아요.';
  if (!time(raw.createdAt) || !time(raw.updatedAt)) return '시각이 올바르지 않아요.';
  if (raw.lastUsedAt !== undefined && !time(raw.lastUsedAt)) return '마지막 사용 시각이 올바르지 않아요.';
  const m: Memory = {
    id: raw.id,
    kind: raw.kind as Memory['kind'],
    subject: raw.subject,
    value: raw.value,
    scope: raw.scope as MemoryScope,
    source: raw.source as MemorySource,
    confidence: raw.confidence,
    importance: raw.importance,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
  if (raw.category !== undefined) {
    if (!str(raw.category, 40)) return '분류가 올바르지 않아요.';
    m.category = raw.category;
  }
  if (raw.characterId !== undefined) {
    if (typeof raw.characterId !== 'string' || !getActiveCharacter(raw.characterId)) return '이 앱에 없거나 사용할 수 없는 캐릭터를 가리켜요.';
    m.characterId = raw.characterId;
  }
  if (m.scope === 'character' && !m.characterId) return '캐릭터 범위 기억에 캐릭터가 없어요.';
  if (raw.conversationId !== undefined) {
    if (typeof raw.conversationId !== 'string' || !refs.conversationIds.has(raw.conversationId)) return '존재하지 않는 대화방을 가리켜요.';
    m.conversationId = raw.conversationId;
  }
  if (m.scope === 'conversation' && !m.conversationId) return '대화방 범위 기억에 대화방이 없어요.';
  if (raw.sourceConversationId !== undefined) {
    if (typeof raw.sourceConversationId !== 'string' || !refs.conversationIds.has(raw.sourceConversationId)) return '원본 대화방이 존재하지 않아요.';
    m.sourceConversationId = raw.sourceConversationId;
  }
  if (raw.sourceMessageId !== undefined) {
    if (typeof raw.sourceMessageId !== 'string' || !refs.messageIds.has(raw.sourceMessageId)) return '원본 메시지가 존재하지 않아요.';
    m.sourceMessageId = raw.sourceMessageId;
  }
  for (const k of ['sourceDeleted', 'edited', 'past'] as const) {
    if (raw[k] !== undefined) {
      if (typeof raw[k] !== 'boolean') return `${k} 값이 올바르지 않아요.`;
      if (raw[k]) m[k] = true;
    }
  }
  if (raw.lastUsedAt !== undefined) m.lastUsedAt = raw.lastUsedAt as number;
  if (raw.previousValue !== undefined) {
    if (!str(raw.previousValue, 400)) return '이전 값이 올바르지 않아요.';
    m.previousValue = raw.previousValue;
  }
  if (raw.date !== undefined) {
    const d = raw.date;
    if (!isObj(d) || !str(d.label, 60)) return '날짜 정보가 올바르지 않아요.';
    const date: NonNullable<Memory['date']> = { label: d.label };
    for (const k of ['at', 'month', 'day'] as const) {
      if (d[k] !== undefined) {
        if (typeof d[k] !== 'number' || !Number.isFinite(d[k] as number)) return '날짜 값이 올바르지 않아요.';
        date[k] = d[k] as number;
      }
    }
    m.date = date;
  }
  return m;
}
