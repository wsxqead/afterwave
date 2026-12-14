import type { ChatMessage, Conversation, ViewMode } from '@/types';
import { getActiveCharacter } from '@/features/characters';
import { parseMemory } from '@/memory/validate';
import type { Memory } from '@/memory/types';
import { isValidGroupSize } from '@/features/chat/policy';
import { EMOTIONS, toStoredConversation, toStoredMemory, toStoredMessage } from './serialize';
import { SCHEMA_VERSION, type AppSettingsData, type ProfileData, type Snapshot, type ThemeMode } from './types';

export const BACKUP_FORMAT = 'afterwave-backup';
/** 이보다 큰 파일은 열지 않는다(잘못 고른 파일 방지). 텍스트 길이 기준. */
export const MAX_BACKUP_CHARS = 100 * 1024 * 1024;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  profile: ProfileData;
  settings: AppSettingsData;
  conversations: Conversation[];
  /** 모든 대화방의 메시지. 대화방 안에서는 배열 순서가 곧 시간순 */
  messages: ChatMessage[];
  /** v2부터. 사용자 기억만 담고 로어북·캐릭터 설정은 담지 않는다 */
  memories: Memory[];
}

/** 캐릭터 이미지·대화 패턴 같은 정적 콘텐츠와 개발 진단(debug)은 포함하지 않는다. */
export function buildBackup(s: Snapshot, now = new Date()): BackupFile {
  return {
    format: BACKUP_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    profile: { ...s.profile },
    settings: { ...s.settings },
    conversations: s.conversations.map(toStoredConversation),
    messages: s.conversations.flatMap((c) => (s.messages[c.id] ?? []).map(toStoredMessage)),
    memories: s.memories.map(toStoredMemory),
  };
}

export const backupFileName = (now = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `afterwave-backup-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.json`;
};

/** 백업에서 읽은 데이터. memories가 null이면 v1 백업(기억 정보 없음)이라 현재 기억을 유지한다 */
export type ParsedSnapshot = Omit<Snapshot, 'memories'> & { memories: Memory[] | null };

export type ParseResult =
  | { ok: true; snapshot: ParsedSnapshot; summary: { direct: number; group: number; messages: number; memories: number | null; exportedAt: string | null } }
  | { ok: false; error: string };

const fail = (error: string): ParseResult => ({ ok: false, error });
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/**
 * 백업 JSON을 검증해 Snapshot으로 만든다. 하나라도 어긋나면 전체를 거부하며, 이 함수는 어떤 저장소·상태도 바꾸지 않는다.
 * 검증: JSON 형식 · 파일 종류 · 스키마 버전 · 필드 타입 · id 중복 · 대화방·캐릭터 참조 · 단체방 인원 정책.
 */
export function parseBackup(text: string): ParseResult {
  if (text.length > MAX_BACKUP_CHARS) return fail('파일이 너무 커요. Afterwave 백업 파일이 아닌 것 같아요.');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail('JSON 형식이 아니에요. 파일이 손상됐거나 다른 종류의 파일이에요.');
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) return fail('Afterwave 백업 파일이 아니에요.');
  const ver = raw.schemaVersion;
  if (typeof ver !== 'number' || !Number.isInteger(ver) || ver < 1) return fail('백업 파일의 버전 정보를 읽을 수 없어요.');
  if (ver > SCHEMA_VERSION) return fail(`더 새로운 버전의 앱에서 만든 백업이에요(파일 v${ver}, 이 앱 v${SCHEMA_VERSION}). 앱을 업데이트한 뒤 다시 시도해 주세요.`);
  // ver < SCHEMA_VERSION 이면 여기서 단계별로 변환한다. v1(Phase 3) 백업은 기억·기억 자동 저장 설정이 없다.

  // 프로필
  const p = raw.profile;
  if (!isObj(p) || !str(p.nickname, 64)) return fail('프로필 정보가 올바르지 않아요.');
  const profile: ProfileData = { nickname: p.nickname };

  // 설정
  const st = raw.settings;
  if (!isObj(st)) return fail('설정 정보가 올바르지 않아요.');
  if (st.defaultMode !== 'messenger' && st.defaultMode !== 'visual') return fail('설정의 기본 대화 화면 값이 올바르지 않아요.');
  if (!(['system', 'light', 'dark'] as const).includes(st.themeMode as ThemeMode)) return fail('설정의 화면 모드 값이 올바르지 않아요.');
  if (st.featuredId !== null && !(typeof st.featuredId === 'string' && getActiveCharacter(st.featuredId))) return fail('설정의 대표 캐릭터가 이 앱에 없는 캐릭터예요.');
  if (typeof st.devDiagnostics !== 'boolean') return fail('설정의 개발자 진단 값이 올바르지 않아요.');
  if (ver >= 2 ? typeof st.memoryAutoSave !== 'boolean' : st.memoryAutoSave !== undefined && typeof st.memoryAutoSave !== 'boolean') return fail('설정의 기억 자동 저장 값이 올바르지 않아요.');
  const settings: AppSettingsData = {
    defaultMode: st.defaultMode,
    themeMode: st.themeMode as ThemeMode,
    featuredId: st.featuredId,
    devDiagnostics: st.devDiagnostics,
    memoryAutoSave: st.memoryAutoSave === undefined ? true : (st.memoryAutoSave as boolean),
  };

  // 대화방
  if (!Array.isArray(raw.conversations)) return fail('대화방 목록이 올바르지 않아요.');
  const conversations: Conversation[] = [];
  const convById = new Map<string, Conversation>();
  for (const [i, c] of raw.conversations.entries()) {
    const at = `대화방 ${i + 1}`;
    if (!isObj(c) || !str(c.id, 200) || c.id === '') return fail(`${at}: id가 올바르지 않아요.`);
    if (convById.has(c.id)) return fail(`${at}: id가 중복돼요.`);
    if (c.kind !== 'direct' && c.kind !== 'group') return fail(`${at}: 종류가 올바르지 않아요.`);
    if (!str(c.title, 100)) return fail(`${at}: 이름이 올바르지 않아요.`);
    if (!isTime(c.createdAt) || !isTime(c.updatedAt)) return fail(`${at}: 시각 정보가 올바르지 않아요.`);
    if (!Array.isArray(c.participantIds) || !c.participantIds.every((x) => typeof x === 'string')) return fail(`${at}: 참여자 정보가 올바르지 않아요.`);
    const ids = c.participantIds as string[];
    if (new Set(ids).size !== ids.length) return fail(`${at}: 참여자가 중복돼요.`);
    if (!ids.every((x) => getActiveCharacter(x))) return fail(`${at}: 이 앱에 없거나 아직 사용할 수 없는 캐릭터가 포함돼 있어요.`);
    if (c.kind === 'direct') {
      if (ids.length !== 1 || c.id !== `direct-${ids[0]}`) return fail(`${at}: 개인 대화방 구조가 올바르지 않아요.`);
    } else if (!isValidGroupSize(ids.length)) return fail(`${at}: 단체방 인원이 허용 범위를 벗어나요.`);
    const conv: Conversation = { id: c.id, kind: c.kind, title: c.title, participantIds: ids, createdAt: c.createdAt, updatedAt: c.updatedAt };
    if (c.settings !== undefined) {
      if (!isObj(c.settings)) return fail(`${at}: 대화방 설정이 올바르지 않아요.`);
      const vm = c.settings.viewMode;
      if (vm !== undefined) {
        if (vm !== 'messenger' && vm !== 'visual') return fail(`${at}: 대화방 설정 값이 올바르지 않아요.`);
        conv.settings = { viewMode: vm as ViewMode };
      }
    }
    conversations.push(conv);
    convById.set(conv.id, conv);
  }

  // 메시지
  if (!Array.isArray(raw.messages)) return fail('메시지 목록이 올바르지 않아요.');
  const messages: Record<string, ChatMessage[]> = {};
  for (const c of conversations) messages[c.id] = [];
  const seen = new Set<string>();
  for (const [i, m] of raw.messages.entries()) {
    const at = `메시지 ${i + 1}`;
    if (!isObj(m) || !str(m.id, 200) || m.id === '') return fail(`${at}: id가 올바르지 않아요.`);
    if (seen.has(m.id)) return fail(`${at}: id가 중복돼요.`);
    seen.add(m.id);
    const conv = typeof m.conversationId === 'string' ? convById.get(m.conversationId) : undefined;
    if (!conv) return fail(`${at}: 존재하지 않는 대화방을 가리켜요.`);
    if (m.role !== 'user' && m.role !== 'character') return fail(`${at}: 발화자 종류가 올바르지 않아요.`);
    if (!str(m.text, 20000)) return fail(`${at}: 본문이 올바르지 않아요.`);
    if (!isTime(m.createdAt)) return fail(`${at}: 시각이 올바르지 않아요.`);
    if (typeof m.mock !== 'boolean') return fail(`${at}: mock 값이 올바르지 않아요.`);
    if (m.emotion !== undefined && !EMOTIONS.includes(m.emotion as never)) return fail(`${at}: 감정 값이 올바르지 않아요.`);
    if (m.patternId !== undefined && !str(m.patternId, 200)) return fail(`${at}: 패턴 id가 올바르지 않아요.`);
    if (m.characterId !== undefined && (typeof m.characterId !== 'string' || !conv.participantIds.includes(m.characterId))) return fail(`${at}: 대화방 참여자가 아닌 캐릭터를 가리켜요.`);
    if (m.role === 'character' && m.characterId === undefined) return fail(`${at}: 캐릭터 메시지에 발화자가 없어요.`);
    messages[conv.id]!.push(
      toStoredMessage({
        id: m.id,
        conversationId: conv.id,
        role: m.role,
        text: m.text,
        createdAt: m.createdAt,
        mock: m.mock,
        characterId: m.characterId as string | undefined,
        emotion: m.emotion as ChatMessage['emotion'],
        patternId: m.patternId as string | undefined,
      }),
    );
  }

  // 기억(v2). 참조(대화방·원본 메시지·캐릭터)가 끊긴 기억이 하나라도 있으면 백업 전체를 거부한다.
  let memories: Memory[] | null = null;
  if (ver >= 2) {
    if (!Array.isArray(raw.memories)) return fail('기억 목록이 올바르지 않아요.');
    const refs = { conversationIds: new Set(convById.keys()), messageIds: seen };
    const ids = new Set<string>();
    memories = [];
    for (const [i, rm] of raw.memories.entries()) {
      const r = parseMemory(rm, refs);
      if (typeof r === 'string') return fail(`기억 ${i + 1}: ${r}`);
      if (ids.has(r.id)) return fail(`기억 ${i + 1}: id가 중복돼요.`);
      ids.add(r.id);
      memories.push(r);
    }
  }

  return {
    ok: true,
    snapshot: { profile, settings, conversations, messages, memories },
    summary: {
      direct: conversations.filter((c) => c.kind === 'direct').length,
      group: conversations.filter((c) => c.kind === 'group').length,
      messages: raw.messages.length,
      memories: memories ? memories.length : null,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : null,
    },
  };
}
