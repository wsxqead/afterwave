import type { ChatMessage, Conversation, Emotion } from '@/types';
import type { Memory } from '@/memory/types';
import type { AppSettingsData, ProfileData } from './types';

/**
 * 저장용으로 메시지를 정리한다. `debug`(개발 진단)는 용량이 크고 다시 만들 수 있으므로 저장하지 않는다.
 * 저장하는 것: 발화자, 본문, 감정, 시각, mock 여부, 패턴 id.
 */
export function toStoredMessage(m: ChatMessage): ChatMessage {
  const out: ChatMessage = { id: m.id, conversationId: m.conversationId, role: m.role, text: m.text, createdAt: m.createdAt, mock: m.mock };
  if (m.characterId !== undefined) out.characterId = m.characterId;
  if (m.emotion !== undefined) out.emotion = m.emotion;
  if (m.patternId !== undefined) out.patternId = m.patternId;
  return out;
}

export function toStoredConversation(c: Conversation): Conversation {
  const out: Conversation = { id: c.id, kind: c.kind, title: c.title, participantIds: [...c.participantIds], createdAt: c.createdAt, updatedAt: c.updatedAt };
  if (c.settings && Object.keys(c.settings).length > 0) out.settings = { ...c.settings };
  return out;
}

export const EMOTIONS: readonly Emotion[] = ['neutral', 'happy', 'smile', 'surprised', 'sad', 'worried', 'serious', 'embarrassed', 'angry', 'thoughtful'];

export const DEFAULT_PROFILE: ProfileData = { nickname: '여행자' };
export const DEFAULT_APP_SETTINGS: AppSettingsData = { defaultMode: 'messenger', themeMode: 'system', featuredId: null, devDiagnostics: false, memoryAutoSave: true };

/** 저장용 기억 정리: 정의된 필드만 남기고 undefined는 뺀다 */
export function toStoredMemory(m: Memory): Memory {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(m)) if (v !== undefined) out[k] = v;
  return out as unknown as Memory;
}
