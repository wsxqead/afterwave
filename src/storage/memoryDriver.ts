import type { ChatMessage, Conversation } from '@/types';
import type { Memory } from '@/memory/types';
import { afterConversationsDeleted } from '@/memory/lifecycle';
import { toStoredConversation, toStoredMemory, toStoredMessage } from './serialize';
import { SCHEMA_VERSION, UnsupportedSchemaError, type AppSettingsData, type LoadResult, type ProfileData, type Snapshot, type StorageDriver, type StorageStats, type WriteOp } from './types';

/** 테스트·오류 주입용 메모리 저장소. 앱의 실제 저장소로는 쓰지 않는다. */
export class MemoryDriver implements StorageDriver {
  readonly kind = 'memory' as const;
  profile: ProfileData | null = null;
  settings: AppSettingsData | null = null;
  conversations = new Map<string, Conversation>();
  messages = new Map<string, { seq: number; m: ChatMessage }[]>();
  /** 테스트용: 설정하면 해당 메서드가 이 오류로 실패한다 */
  failOn: Partial<Record<'open' | 'load' | 'apply' | 'replaceAll' | 'clearAll', Error>> = {};
  storedVersion = SCHEMA_VERSION;
  applied = 0;
  memories = new Map<string, Memory>();

  async open() {
    if (this.failOn.open) throw this.failOn.open;
    if (this.storedVersion > SCHEMA_VERSION) throw new UnsupportedSchemaError(this.storedVersion);
  }
  async load(): Promise<LoadResult> {
    if (this.failOn.load) throw this.failOn.load;
    const conversations = [...this.conversations.values()].sort((a, b) => a.createdAt - b.createdAt);
    const messages: Record<string, ChatMessage[]> = {};
    for (const c of conversations) messages[c.id] = (this.messages.get(c.id) ?? []).slice().sort((a, b) => a.seq - b.seq).map((x) => x.m);
    return { profile: this.profile, settings: this.settings, conversations, messages, memories: [...this.memories.values()].sort((a, b) => a.createdAt - b.createdAt) };
  }
  async apply(ops: WriteOp[]) {
    if (this.failOn.apply) throw this.failOn.apply;
    this.applied += ops.length;
    for (const op of ops) {
      if (op.t === 'profile') this.profile = op.value;
      else if (op.t === 'settings') this.settings = op.value;
      else if (op.t === 'putConversation') this.conversations.set(op.conversation.id, toStoredConversation(op.conversation));
      else if (op.t === 'deleteConversation') {
        this.setMemories(afterConversationsDeleted([...this.memories.values()], [op.id]));
        this.conversations.delete(op.id);
        this.messages.delete(op.id);
      } else if (op.t === 'putMessage') {
        const list = (this.messages.get(op.message.conversationId) ?? []).filter((x) => x.m.id !== op.message.id);
        list.push({ seq: op.seq, m: toStoredMessage(op.message) });
        this.messages.set(op.message.conversationId, list);
      } else if (op.t === 'deleteMessages') {
        const ids = new Set(op.ids);
        for (const [k, v] of this.messages) this.messages.set(k, v.filter((x) => !ids.has(x.m.id)));
      } else if (op.t === 'clearConversations') {
        this.setMemories(afterConversationsDeleted([...this.memories.values()], 'all'));
        this.conversations.clear();
        this.messages.clear();
      } else if (op.t === 'putMemory') this.memories.set(op.memory.id, toStoredMemory(op.memory));
      else if (op.t === 'deleteMemories') for (const id of op.ids) this.memories.delete(id);
      else if (op.t === 'clearMemories') this.memories.clear();
    }
  }
  async replaceAll(s: Snapshot) {
    if (this.failOn.replaceAll) throw this.failOn.replaceAll;
    await this.apply([{ t: 'clearConversations' }, { t: 'clearMemories' }, { t: 'profile', value: s.profile }, { t: 'settings', value: s.settings }]);
    for (const memory of s.memories) await this.apply([{ t: 'putMemory', memory }]);
    for (const c of s.conversations) {
      await this.apply([{ t: 'putConversation', conversation: c }]);
      for (const [i, m] of (s.messages[c.id] ?? []).entries()) await this.apply([{ t: 'putMessage', message: m, seq: i }]);
    }
  }
  async clearAll() {
    if (this.failOn.clearAll) throw this.failOn.clearAll;
    this.profile = null;
    this.settings = null;
    this.conversations.clear();
    this.messages.clear();
    this.memories.clear();
  }
  private setMemories(list: Memory[]) {
    this.memories = new Map(list.map((m) => [m.id, m]));
  }
  async stats(): Promise<StorageStats> {
    const convs = [...this.conversations.values()];
    return {
      conversations: convs.length,
      direct: convs.filter((c) => c.kind === 'direct').length,
      group: convs.filter((c) => c.kind === 'group').length,
      messages: [...this.messages.values()].reduce((n, l) => n + l.length, 0),
      memories: this.memories.size,
      usedBytes: null,
      quotaBytes: null,
    };
  }
  async close() {}
}
