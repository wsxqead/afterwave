import type { ChatMessage, Conversation } from '@/types';
import type { Memory } from '@/memory/types';
import { toStoredConversation, toStoredMemory, toStoredMessage } from './serialize';
import {
  SCHEMA_VERSION,
  UnsupportedSchemaError,
  type AppSettingsData,
  type LoadResult,
  type ProfileData,
  type Snapshot,
  type StorageDriver,
  type StorageStats,
  type WriteOp,
} from './types';

/** SQLite 연결의 최소 인터페이스. Android는 expo-sqlite, 테스트는 node:sqlite를 이 모양으로 감싼다. */
export interface SqlDb {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: (string | number | null)[]): Promise<void>;
  all<T>(sql: string, params?: (string | number | null)[]): Promise<T[]>;
  /** fn이 throw하면 롤백 */
  transaction(fn: () => Promise<void>): Promise<void>;
  close(): Promise<void>;
  /** DB 파일 크기(알 수 있을 때) */
  fileSize?(): Promise<number | null>;
}

const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  settings TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  character_id TEXT NOT NULL,
  PRIMARY KEY (conversation_id, position)
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY NOT NULL,
  conversation_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  role TEXT NOT NULL,
  character_id TEXT,
  text TEXT NOT NULL,
  emotion TEXT,
  created_at INTEGER NOT NULL,
  mock INTEGER NOT NULL,
  pattern_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages (conversation_id, seq);
`;

const SCHEMA_V2 = `
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  subject TEXT NOT NULL,
  value TEXT NOT NULL,
  category TEXT,
  scope TEXT NOT NULL,
  character_id TEXT,
  conversation_id TEXT,
  source TEXT NOT NULL,
  source_message_id TEXT,
  source_conversation_id TEXT,
  source_deleted INTEGER NOT NULL DEFAULT 0,
  confidence REAL NOT NULL,
  importance INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_used_at INTEGER,
  edited INTEGER NOT NULL DEFAULT 0,
  past INTEGER NOT NULL DEFAULT 0,
  date_json TEXT,
  previous_value TEXT
);
CREATE INDEX IF NOT EXISTS idx_memories_scope ON memories (scope, character_id);
CREATE INDEX IF NOT EXISTS idx_memories_conv ON memories (conversation_id);
CREATE INDEX IF NOT EXISTS idx_memories_source ON memories (source_conversation_id);
`;

/**
 * 스키마 마이그레이션. 인덱스 n은 "버전 n으로 올리는" 단계. 새 버전은 항목을 추가한다.
 * 모든 단계는 하나의 트랜잭션 안에서 실행되어 도중에 실패하면 이전 상태가 유지된다.
 */
const MIGRATIONS: ((db: SqlDb) => Promise<void>)[] = [
  async () => undefined, // 0: 미사용
  async (db) => db.exec(SCHEMA_V1), // 1
  async (db) => db.exec(SCHEMA_V2), // 2: 사용자 기억
];

interface ConvRow { id: string; kind: string; title: string; settings: string | null; created_at: number; updated_at: number }
interface PartRow { conversation_id: string; character_id: string }
interface MsgRow {
  id: string; conversation_id: string; role: string; character_id: string | null; text: string; emotion: string | null;
  created_at: number; mock: number; pattern_id: string | null;
}

interface MemRow {
  id: string; kind: string; subject: string; value: string; category: string | null; scope: string; character_id: string | null; conversation_id: string | null;
  source: string; source_message_id: string | null; source_conversation_id: string | null; source_deleted: number; confidence: number; importance: number;
  created_at: number; updated_at: number; last_used_at: number | null; edited: number; past: number; date_json: string | null; previous_value: string | null;
}
const MEM_COLS = 'id, kind, subject, value, category, scope, character_id, conversation_id, source, source_message_id, source_conversation_id, source_deleted, confidence, importance, created_at, updated_at, last_used_at, edited, past, date_json, previous_value';

function rowToMemory(r: MemRow): Memory {
  const m: Memory = { id: r.id, kind: r.kind as Memory['kind'], subject: r.subject, value: r.value, scope: r.scope as Memory['scope'], source: r.source as Memory['source'], confidence: r.confidence, importance: r.importance, createdAt: r.created_at, updatedAt: r.updated_at };
  if (r.category !== null) m.category = r.category;
  if (r.character_id !== null) m.characterId = r.character_id;
  if (r.conversation_id !== null) m.conversationId = r.conversation_id;
  if (r.source_message_id !== null) m.sourceMessageId = r.source_message_id;
  if (r.source_conversation_id !== null) m.sourceConversationId = r.source_conversation_id;
  if (r.source_deleted) m.sourceDeleted = true;
  if (r.last_used_at !== null) m.lastUsedAt = r.last_used_at;
  if (r.edited) m.edited = true;
  if (r.past) m.past = true;
  if (r.date_json) m.date = JSON.parse(r.date_json) as Memory['date'];
  if (r.previous_value !== null) m.previousValue = r.previous_value;
  return m;
}

const MSG_COLS = 'id, conversation_id, seq, role, character_id, text, emotion, created_at, mock, pattern_id';

export class SqlDriver implements StorageDriver {
  readonly kind = 'sqlite' as const;
  private db: SqlDb | null = null;

  constructor(private readonly openDb: () => Promise<SqlDb>) {}

  private get d(): SqlDb {
    if (!this.db) throw new Error('저장소가 열려 있지 않습니다.');
    return this.db;
  }

  async open(): Promise<void> {
    const db = await this.openDb();
    try {
      await db.exec('CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);');
      const rows = await db.all<{ value: string }>("SELECT value FROM kv WHERE key = 'schemaVersion'");
      const found = rows[0] ? Number(rows[0].value) : 0;
      if (!Number.isInteger(found) || found < 0) throw new Error('저장된 데이터 버전을 읽을 수 없습니다.');
      if (found > SCHEMA_VERSION) throw new UnsupportedSchemaError(found);
      if (found < SCHEMA_VERSION) {
        await db.transaction(async () => {
          for (let v = found + 1; v <= SCHEMA_VERSION; v++) await MIGRATIONS[v]!(db);
          await db.run("INSERT OR REPLACE INTO kv (key, value) VALUES ('schemaVersion', ?)", [String(SCHEMA_VERSION)]);
        });
      }
    } catch (e) {
      await db.close().catch(() => undefined);
      throw e;
    }
    this.db = db;
  }

  async load(): Promise<LoadResult> {
    const db = this.d;
    const kv = await db.all<{ key: string; value: string }>("SELECT key, value FROM kv WHERE key IN ('profile', 'settings')");
    const get = <T>(k: string): T | null => {
      const r = kv.find((x) => x.key === k);
      return r ? (JSON.parse(r.value) as T) : null;
    };
    const convRows = await db.all<ConvRow>('SELECT id, kind, title, settings, created_at, updated_at FROM conversations ORDER BY created_at, id');
    const parts = await db.all<PartRow>('SELECT conversation_id, character_id FROM conversation_participants ORDER BY conversation_id, position');
    const partMap = new Map<string, string[]>();
    for (const p of parts) (partMap.get(p.conversation_id) ?? partMap.set(p.conversation_id, []).get(p.conversation_id)!).push(p.character_id);
    const conversations: Conversation[] = convRows.map((r) => {
      const c: Conversation = { id: r.id, kind: r.kind as Conversation['kind'], title: r.title, participantIds: partMap.get(r.id) ?? [], createdAt: r.created_at, updatedAt: r.updated_at };
      if (r.settings) c.settings = JSON.parse(r.settings) as Conversation['settings'];
      return c;
    });
    const messages: Record<string, ChatMessage[]> = {};
    for (const c of conversations) messages[c.id] = [];
    const msgRows = await db.all<MsgRow>(`SELECT ${MSG_COLS} FROM messages ORDER BY conversation_id, seq`);
    for (const r of msgRows) {
      const list = messages[r.conversation_id];
      if (!list) continue; // 대화방 없는 고아 메시지는 무시(삭제하지는 않는다)
      const m: ChatMessage = { id: r.id, conversationId: r.conversation_id, role: r.role as ChatMessage['role'], text: r.text, createdAt: r.created_at, mock: r.mock === 1 };
      if (r.character_id !== null) m.characterId = r.character_id;
      if (r.emotion !== null) m.emotion = r.emotion as ChatMessage['emotion'];
      if (r.pattern_id !== null) m.patternId = r.pattern_id;
      list.push(m);
    }
    const memRows = await db.all<MemRow>(`SELECT ${MEM_COLS} FROM memories ORDER BY created_at, id`);
    return { profile: get<ProfileData>('profile'), settings: get<AppSettingsData>('settings'), conversations, messages, memories: memRows.map(rowToMemory) };
  }

  private async applyOp(op: WriteOp): Promise<void> {
    const db = this.d;
    switch (op.t) {
      case 'profile':
        return db.run("INSERT OR REPLACE INTO kv (key, value) VALUES ('profile', ?)", [JSON.stringify(op.value)]);
      case 'settings':
        return db.run("INSERT OR REPLACE INTO kv (key, value) VALUES ('settings', ?)", [JSON.stringify(op.value)]);
      case 'putConversation': {
        const c = toStoredConversation(op.conversation);
        await db.run('INSERT OR REPLACE INTO conversations (id, kind, title, settings, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [
          c.id, c.kind, c.title, c.settings ? JSON.stringify(c.settings) : null, c.createdAt, c.updatedAt,
        ]);
        await db.run('DELETE FROM conversation_participants WHERE conversation_id = ?', [c.id]);
        for (let i = 0; i < c.participantIds.length; i++)
          await db.run('INSERT INTO conversation_participants (conversation_id, position, character_id) VALUES (?, ?, ?)', [c.id, i, c.participantIds[i]!]);
        return;
      }
      case 'deleteConversation':
        // 기억: 대화방 범위는 삭제, 나머지는 원본 참조만 정리(memory/lifecycle.ts와 같은 규칙)
        await db.run("DELETE FROM memories WHERE scope = 'conversation' AND conversation_id = ?", [op.id]);
        await db.run('UPDATE memories SET source_message_id = NULL, source_conversation_id = NULL, source_deleted = 1 WHERE source_conversation_id = ?', [op.id]);
        await db.run('DELETE FROM messages WHERE conversation_id = ?', [op.id]);
        await db.run('DELETE FROM conversation_participants WHERE conversation_id = ?', [op.id]);
        return db.run('DELETE FROM conversations WHERE id = ?', [op.id]);
      case 'putMessage': {
        const m = toStoredMessage(op.message);
        return db.run(`INSERT OR REPLACE INTO messages (${MSG_COLS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
          m.id, m.conversationId, op.seq, m.role, m.characterId ?? null, m.text, m.emotion ?? null, m.createdAt, m.mock ? 1 : 0, m.patternId ?? null,
        ]);
      }
      case 'deleteMessages':
        for (const id of op.ids) await db.run('DELETE FROM messages WHERE id = ?', [id]);
        return;
      case 'clearConversations':
        await db.run("DELETE FROM memories WHERE scope = 'conversation'");
        await db.run('UPDATE memories SET source_message_id = NULL, source_conversation_id = NULL, source_deleted = 1 WHERE source_message_id IS NOT NULL OR source_conversation_id IS NOT NULL');
        await db.run('DELETE FROM messages');
        await db.run('DELETE FROM conversation_participants');
        return db.run('DELETE FROM conversations');
      case 'putMemory': {
        const m = toStoredMemory(op.memory);
        return db.run(`INSERT OR REPLACE INTO memories (${MEM_COLS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
          m.id, m.kind, m.subject, m.value, m.category ?? null, m.scope, m.characterId ?? null, m.conversationId ?? null, m.source, m.sourceMessageId ?? null, m.sourceConversationId ?? null,
          m.sourceDeleted ? 1 : 0, m.confidence, m.importance, m.createdAt, m.updatedAt, m.lastUsedAt ?? null, m.edited ? 1 : 0, m.past ? 1 : 0, m.date ? JSON.stringify(m.date) : null, m.previousValue ?? null,
        ]);
      }
      case 'deleteMemories':
        for (const id of op.ids) await db.run('DELETE FROM memories WHERE id = ?', [id]);
        return;
      case 'clearMemories':
        return db.run('DELETE FROM memories');
    }
  }

  apply(ops: WriteOp[]): Promise<void> {
    return this.d.transaction(async () => {
      for (const op of ops) await this.applyOp(op);
    });
  }

  replaceAll(s: Snapshot): Promise<void> {
    return this.d.transaction(async () => {
      await this.clearConversationTables();
      await this.d.run('DELETE FROM memories');
      await this.applyOp({ t: 'profile', value: s.profile });
      await this.applyOp({ t: 'settings', value: s.settings });
      for (const c of s.conversations) {
        await this.applyOp({ t: 'putConversation', conversation: c });
      }
      for (const c of s.conversations) {
        const list = s.messages[c.id] ?? [];
        for (let i = 0; i < list.length; i++) await this.applyOp({ t: 'putMessage', message: list[i]!, seq: i });
      }
      for (const memory of s.memories) await this.applyOp({ t: 'putMemory', memory });
    });
  }

  private async clearConversationTables(): Promise<void> {
    await this.d.run('DELETE FROM messages');
    await this.d.run('DELETE FROM conversation_participants');
    await this.d.run('DELETE FROM conversations');
  }

  clearAll(): Promise<void> {
    return this.d.transaction(async () => {
      await this.clearConversationTables();
      await this.d.run('DELETE FROM memories');
      await this.d.run("DELETE FROM kv WHERE key IN ('profile', 'settings')");
    });
  }

  async stats(): Promise<StorageStats> {
    const db = this.d;
    const one = async (sql: string) => Number((await db.all<{ n: number }>(sql))[0]?.n ?? 0);
    return {
      conversations: await one('SELECT COUNT(*) AS n FROM conversations'),
      direct: await one("SELECT COUNT(*) AS n FROM conversations WHERE kind = 'direct'"),
      group: await one("SELECT COUNT(*) AS n FROM conversations WHERE kind = 'group'"),
      messages: await one('SELECT COUNT(*) AS n FROM messages'),
      memories: await one('SELECT COUNT(*) AS n FROM memories'),
      usedBytes: (await db.fileSize?.().catch(() => null)) ?? null,
      quotaBytes: null,
    };
  }

  async close(): Promise<void> {
    await this.db?.close();
    this.db = null;
  }
}
