import { create } from 'zustand';
import { afterConversationsDeleted } from '@/memory/lifecycle';
import { applyResult } from '@/memory/manager';
import type { Memory, PendingConfirm } from '@/memory/types';
import { persist } from '@/storage/writer';

interface MemoryState {
  memories: Memory[];
  /** 값 변경 확인 대기(메모리상에만 있음, 저장하지 않는다) */
  pending: PendingConfirm | null;
  /** 저장소에서 읽은 값·복원한 값 반영(저장 작업 없음) */
  loadMemories: (list: Memory[]) => void;
  /** 대화에서 만들어진 변경을 반영하고 저장한다(채팅 흐름: 화면 먼저, 저장은 큐) */
  applyChanges: (r: { upserts: Memory[]; deletedIds: string[]; pending: PendingConfirm | null }) => void;
  /** 대화방이 삭제됐을 때의 화면 쪽 반영(저장소 쪽은 드라이버가 같은 규칙으로 처리) */
  onConversationsDeleted: (ids: readonly string[] | 'all') => void;
  /** 기억을 쓴 시각 기록(저장함) */
  touch: (ids: readonly string[], now: number) => void;
}

export const useMemories = create<MemoryState>((set, get) => ({
  memories: [],
  pending: null,
  loadMemories: (memories) => set({ memories, pending: null }),
  applyChanges: (r) => {
    if (r.upserts.length || r.deletedIds.length) set({ memories: applyResult(get().memories, r), pending: r.pending });
    else set({ pending: r.pending });
    for (const memory of r.upserts) persist({ t: 'putMemory', memory });
    if (r.deletedIds.length) persist({ t: 'deleteMemories', ids: r.deletedIds });
  },
  onConversationsDeleted: (ids) => set((s) => ({ memories: afterConversationsDeleted(s.memories, ids), pending: null })),
  touch: (ids, now) => {
    if (!ids.length) return;
    const idSet = new Set(ids);
    const next = get().memories.map((m) => (idSet.has(m.id) ? { ...m, lastUsedAt: now } : m));
    set({ memories: next });
    for (const m of next) if (idSet.has(m.id)) persist({ t: 'putMemory', memory: m });
  },
}));
