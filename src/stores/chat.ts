import { create } from 'zustand';
import type { ChatMessage, Conversation, ViewMode } from '@/types';
import { persist } from '@/storage/writer';
import { getActiveCharacter } from '@/features/characters';
import { isValidGroupSize } from '@/features/chat/policy';
import { appEngine, CALL_NAMES, typingDelay, type DialogueEngine } from '@/engines/dialogue';
import { processUserMessage } from '@/memory/manager';
import type { MemoryEvent } from '@/memory/types';
import { DEFAULT_NICKNAME, useSettings } from './settings';
import { useMemories } from './memory';

interface ChatState {
  conversations: Record<string, Conversation>;
  messages: Record<string, ChatMessage[]>;
  /** 현재 입력 중인 캐릭터 id 목록 */
  typing: Record<string, string[]>;
  hasConversation: (id: string) => boolean;
  /** 활성 캐릭터만 허용. 비활성/없는 캐릭터면 null */
  ensureDirect: (characterId: string) => string | null;
  /** 모든 참여자가 활성이고 인원 정책(최소~최대)을 만족해야 한다. 아니면 null */
  createGroup: (title: string, participantIds: string[]) => string | null;
  renameGroup: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
  /** 모든 대화방·메시지를 지운다(프로필·설정은 유지) */
  clearAll: () => void;
  /** 저장소에서 읽은 값·복원한 값을 반영한다(진행 중인 응답 취소, 저장 작업 없음) */
  loadData: (conversations: Conversation[], messages: Record<string, ChatMessage[]>) => void;
  setConversationViewMode: (id: string, mode: ViewMode) => void;
  send: (conversationId: string, text: string, targetId?: string | null) => void;
  stop: (conversationId: string) => void;
  regenerate: (conversationId: string) => void;
}

// 사용할 대화 엔진: 패턴이 있는 캐릭터는 오프라인 패턴 엔진, 나머지는 Mock (appEngine).
let engine: DialogueEngine = appEngine;
export const setDialogueEngine = (e: DialogueEngine) => {
  engine = e;
};

/** 부를 이름: 설정에서 직접 정한 이름 > 불러 달라고 한 호칭 > 알려 준 이름. 기본값("여행자")은 부르지 않는다 */
const chosenName = () => {
  const n = useSettings.getState().nickname.trim();
  if (n && n !== DEFAULT_NICKNAME) return n;
  const mems = useMemories.getState().memories;
  return mems.find((m) => m.kind === 'nickname' && m.scope === 'user')?.value ?? mems.find((m) => m.kind === 'name' && m.scope === 'user')?.value ?? null;
};

// 진행 중인 응답 타이머 (UI 연출용, 컴포넌트 상태 밖)
const timers = new Map<string, ReturnType<typeof setTimeout>[]>();
const lastRequest = new Map<string, { text: string; targetId: string | null; events: MemoryEvent[] }>();
let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export const useChat = create<ChatState>((set, get) => {
  const clearTimers = (id: string) => {
    timers.get(id)?.forEach(clearTimeout);
    timers.delete(id);
    set((s) => ({ typing: { ...s.typing, [id]: [] } }));
  };

  const startReplies = (id: string, text: string, targetId: string | null, events: MemoryEvent[], avoidTexts: string[] = []) => {
    const conv = get().conversations[id];
    if (!conv) return;
    clearTimers(id);
    lastRequest.set(id, { text, targetId, events });
    const turns = engine.respond({
      conversation: { id, kind: conv.kind, participantIds: conv.participantIds },
      userMessage: { text, targetId },
      history: get().messages[id] ?? [],
      context: { userName: chosenName(), now: Date.now(), avoidTexts, memory: { memories: useMemories.getState().memories, events } },
    });
    const handles: ReturnType<typeof setTimeout>[] = [];
    let elapsed = 0;
    for (const turn of turns) {
      const start = elapsed;
      elapsed += typingDelay(text);
      handles.push(
        setTimeout(() => set((s) => ({ typing: { ...s.typing, [id]: [...(s.typing[id] ?? []), turn.speakerId] } })), start),
        setTimeout(() => {
          const now = Date.now();
          if (turn.usedMemoryIds?.length) useMemories.getState().touch(turn.usedMemoryIds, now);
          const msg: ChatMessage = {
            id: uid('m'),
            conversationId: id,
            role: 'character',
            characterId: turn.speakerId,
            text: turn.text,
            emotion: turn.emotion,
            createdAt: now,
            mock: turn.mock,
            patternId: turn.patternId,
            debug: turn.debug,
          };
          // 대화방이 그 사이 삭제됐다면 확정하지 않는다
          if (!get().conversations[id]) return;
          const seq = (get().messages[id] ?? []).length;
          set((s) => ({
            messages: { ...s.messages, [id]: [...(s.messages[id] ?? []), msg] },
            typing: { ...s.typing, [id]: (s.typing[id] ?? []).filter((x) => x !== turn.speakerId) },
            conversations: { ...s.conversations, [id]: { ...s.conversations[id]!, updatedAt: now } },
          }));
          // 실제로 확정(화면에 표시)된 메시지만 저장한다. 응답 중단 시 아직 확정되지 않은 응답은 저장되지 않는다.
          persist({ t: 'putMessage', message: msg, seq }, { t: 'putConversation', conversation: get().conversations[id]! });
        }, elapsed),
      );
    }
    timers.set(id, handles);
  };

  return {
    conversations: {},
    messages: {},
    typing: {},
    hasConversation: (id) => id in get().conversations,
    ensureDirect: (characterId) => {
      const ch = getActiveCharacter(characterId);
      if (!ch) return null;
      const id = `direct-${characterId}`;
      if (!get().conversations[id]) {
        const now = Date.now();
        const conversation: Conversation = { id, kind: 'direct', title: ch.nameKo, participantIds: [characterId], createdAt: now, updatedAt: now };
        set((s) => ({ conversations: { ...s.conversations, [id]: conversation }, messages: { ...s.messages, [id]: [] } }));
        persist({ t: 'putConversation', conversation });
      }
      return id;
    },
    createGroup: (title, participantIds) => {
      const ids = Array.from(new Set(participantIds));
      if (!ids.every((cid) => getActiveCharacter(cid)) || !isValidGroupSize(ids.length)) return null;
      const id = uid('group');
      const now = Date.now();
      const conversation: Conversation = { id, kind: 'group', title, participantIds: ids, createdAt: now, updatedAt: now };
      set((s) => ({ conversations: { ...s.conversations, [id]: conversation }, messages: { ...s.messages, [id]: [] } }));
      persist({ t: 'putConversation', conversation });
      return id;
    },
    renameGroup: (id, title) => {
      if (!get().conversations[id]) return;
      set((s) => ({ conversations: { ...s.conversations, [id]: { ...s.conversations[id]!, title } } }));
      persist({ t: 'putConversation', conversation: get().conversations[id]! });
    },
    setConversationViewMode: (id, viewMode) => {
      const conv = get().conversations[id];
      if (!conv || conv.settings?.viewMode === viewMode) return;
      set((s) => ({ conversations: { ...s.conversations, [id]: { ...conv, settings: { ...conv.settings, viewMode } } } }));
      persist({ t: 'putConversation', conversation: get().conversations[id]! });
    },
    deleteConversation: (id) => {
      clearTimers(id);
      lastRequest.delete(id);
      set((s) => {
        const { [id]: _c, ...conversations } = s.conversations;
        const { [id]: _m, ...messages } = s.messages;
        return { conversations, messages };
      });
      persist({ t: 'deleteConversation', id });
      useMemories.getState().onConversationsDeleted([id]);
    },
    clearAll: () => {
      for (const id of Array.from(timers.keys())) clearTimers(id);
      lastRequest.clear();
      set({ conversations: {}, messages: {}, typing: {} });
      persist({ t: 'clearConversations' });
      useMemories.getState().onConversationsDeleted('all');
    },
    loadData: (conversations, messages) => {
      for (const id of Array.from(timers.keys())) clearTimers(id);
      lastRequest.clear();
      set({ conversations: Object.fromEntries(conversations.map((c) => [c.id, c])), messages: { ...messages }, typing: {} });
    },
    send: (id, text, targetId = null) => {
      const body = text.trim();
      if (!body || !get().conversations[id]) return;
      const now = Date.now();
      const msg: ChatMessage = {
        id: uid('m'),
        conversationId: id,
        role: 'user',
        characterId: targetId ?? undefined,
        text: body,
        createdAt: now,
        mock: false,
      };
      const seq = (get().messages[id] ?? []).length;
      set((s) => ({
        messages: { ...s.messages, [id]: [...(s.messages[id] ?? []), msg] },
        conversations: { ...s.conversations, [id]: { ...s.conversations[id]!, updatedAt: now } },
      }));
      persist({ t: 'putMessage', message: msg, seq }, { t: 'putConversation', conversation: get().conversations[id]! });
      // 기억: 사용자 메시지마다 한 번만 추출·반영한다(재생성·재시작은 재추출하지 않는다)
      const conv = get().conversations[id]!;
      const prevUser = [...(get().messages[id] ?? [])].slice(0, -1).reverse().find((m) => m.role === 'user');
      const mem = useMemories.getState();
      const result = processUserMessage({
        text: body,
        messageId: msg.id,
        now,
        conv,
        prevUser: prevUser ? { id: prevUser.id, text: prevUser.text } : undefined,
        autoSave: useSettings.getState().memoryAutoSave,
        callNames: conv.participantIds.flatMap((pid) => CALL_NAMES[pid] ?? []),
        memories: mem.memories,
        pending: mem.pending,
        newId: () => uid('mem'),
      });
      mem.applyChanges(result);
      startReplies(id, body, targetId, result.events);
    },
    stop: (id) => clearTimers(id),
    regenerate: (id) => {
      // 앱을 다시 열어 메모리의 마지막 요청이 없으면 저장된 마지막 사용자 메시지로 대신한다
      const lastUserMsg = [...(get().messages[id] ?? [])].reverse().find((m) => m.role === 'user');
      const req = lastRequest.get(id) ?? (lastUserMsg ? { text: lastUserMsg.text, targetId: lastUserMsg.characterId ?? null, events: [] as MemoryEvent[] } : undefined);
      if (!req) return;
      clearTimers(id);
      // 마지막 사용자 메시지 이후의 캐릭터 응답 제거 (같은 문장이 다시 나오지 않도록 기억해 둔다)
      const avoid: string[] = [];
      const removedIds: string[] = [];
      set((s) => {
        const list = s.messages[id] ?? [];
        let lastUser = -1;
        list.forEach((m, i) => {
          if (m.role === 'user') lastUser = i;
        });
        const removed = list.slice(lastUser + 1).filter((m) => m.role === 'character');
        avoid.push(...removed.map((m) => m.text));
        removedIds.push(...removed.map((m) => m.id));
        return { messages: { ...s.messages, [id]: list.slice(0, lastUser + 1) } };
      });
      persist({ t: 'deleteMessages', ids: removedIds });
      startReplies(id, req.text, req.targetId, req.events, avoid);
    },
  };
});
