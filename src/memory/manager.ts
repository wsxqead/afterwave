import type { ConversationKind } from '@/types';
import { detectIntent, extractCandidates, isNonAssertion, isSecret, setCharacterNames, type Candidate, type ForgetTarget } from './extract';
import { scopeForNew, visibleMemories } from './policy';
import { SINGLETON_KINDS, type Memory, type MemoryEvent, type MemoryKind, type PendingConfirm } from './types';

/** 이 시간 안에 만들어지거나 쓰인 기억을 "방금/그거"로 가리킨다 */
const RECENT_MS = 10 * 60 * 1000;
export const PENDING_TURNS = 2;
const MAX_NOTE = 120;

export interface ProcessInput {
  text: string;
  messageId: string;
  now: number;
  conv: { id: string; kind: ConversationKind; participantIds: readonly string[] };
  /** 이 대화방에서 바로 앞의 사용자 메시지("이건 기억해 줘"가 가리키는 문장) */
  prevUser?: { id: string; text: string };
  autoSave: boolean;
  /** 이 대화의 캐릭터들을 부르는 이름(그 이름이 주어인 문장은 사용자 정보로 저장하지 않는다) */
  callNames?: readonly string[];
  memories: readonly Memory[];
  pending: PendingConfirm | null;
  newId: () => string;
}

export interface ProcessResult {
  /** 새로 만들거나 바뀐 기억(저장 대상) */
  upserts: Memory[];
  deletedIds: string[];
  pending: PendingConfirm | null;
  events: MemoryEvent[];
}

const isNonAssertionBare = (t: string) => isNonAssertion(t.replace(/[?？]/g, ''), t) || /[?？]\s*$/.test(t.trim());
const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** 이 대화방에서 사용자가 말로 다룰 수 있는 기억(범위 정책 적용) */
function workingSet(input: ProcessInput): Memory[] {
  const viewer = { speakerId: input.conv.participantIds[0] ?? '', conversationId: input.conv.id, kind: input.conv.kind };
  // 지난 취향(past)도 같은 범위 안에서는 중복 판단에 필요하므로 포함한다(말·응답에는 쓰지 않는다)
  return input.memories.filter((m) => visibleMemories([{ ...m, past: false }], viewer).length > 0);
}

function resolveRecent(set: Memory[], input: ProcessInput): Memory[] {
  const bySource = input.prevUser ? set.filter((m) => m.sourceMessageId === input.prevUser!.id) : [];
  if (bySource.length) return bySource;
  const recent = set.filter((m) => !m.past && (m.sourceConversationId === input.conv.id || m.lastUsedAt) && Math.max(m.createdAt, m.lastUsedAt ?? 0) >= input.now - RECENT_MS);
  if (!recent.length) return [];
  const newest = Math.max(...recent.map((m) => Math.max(m.createdAt, m.lastUsedAt ?? 0)));
  return recent.filter((m) => Math.max(m.createdAt, m.lastUsedAt ?? 0) === newest);
}

function resolveForget(t: ForgetTarget, set: Memory[], input: ProcessInput): Memory[] | 'none' {
  const live = set.filter((m) => !m.past);
  let cands: Memory[];
  if (t.recent) cands = resolveRecent(live, input);
  else if (t.kind) cands = live.filter((m) => m.kind === t.kind || (t.kind === 'name' && m.kind === 'nickname'));
  else if (t.term) {
    const k = norm(t.term);
    cands = live.filter((m) => norm(m.subject).includes(k) || norm(m.value).includes(k) || k.includes(norm(m.subject)));
  } else cands = [];
  if (!cands.length) return 'none';
  // 후보가 여럿이면(범위가 넓은 "전부" 요청 포함) 호출자가 임의로 지우지 않고 되묻는다
  return cands;
}

function build(input: ProcessInput, c: Candidate, source: Memory['source'], conf?: number): Memory {
  const sc = scopeForNew(c.kind, input.conv);
  return {
    id: input.newId(),
    kind: c.kind,
    subject: c.subject,
    value: c.value,
    category: c.category,
    ...sc,
    source,
    sourceMessageId: input.messageId,
    sourceConversationId: input.conv.id,
    confidence: source === 'auto' ? (conf ?? c.confidence) : 1,
    importance: c.kind === 'birthday' || c.kind === 'schedule' || c.kind === 'name' ? 3 : 2,
    createdAt: input.now,
    updatedAt: input.now,
    date: c.date,
  };
}

/** 한 후보를 기억 목록에 반영한다(중복·정정·충돌 처리) */
function upsert(c: Candidate, source: Memory['source'], input: ProcessInput, set: Memory[], out: ProcessResult): void {
  const fresh = build(input, c, source);
  const same = (m: Memory) => m.scope === fresh.scope && m.characterId === fresh.characterId && m.conversationId === fresh.conversationId;
  const bucket = set.filter(same);
  const push = (m: Memory) => {
    out.upserts = [...out.upserts.filter((x) => x.id !== m.id), m];
    const i = set.findIndex((x) => x.id === m.id);
    if (i >= 0) set[i] = m;
    else set.push(m);
  };

  if (c.pastSubject) {
    const old = bucket.find((m) => m.kind === 'like' && norm(m.subject) === norm(c.pastSubject!) && !m.past);
    if (old) {
      const next = { ...old, past: true, updatedAt: input.now };
      push(next);
      out.events.push({ type: 'updated', memory: next, before: old, reason: 'past' });
    }
  }

  const explicit = c.correction || source === 'request';
  if (SINGLETON_KINDS.has(c.kind)) {
    const ex = bucket.find((m) => m.kind === c.kind && !m.past);
    if (!ex) {
      push(fresh);
      out.events.push({ type: 'saved', memory: fresh });
    } else if (norm(ex.value) === norm(c.value)) out.events.push({ type: 'duplicate', memory: ex });
    else if (explicit) {
      const next: Memory = { ...ex, value: c.value, date: c.date ?? ex.date, previousValue: ex.value, updatedAt: input.now, sourceMessageId: input.messageId, sourceConversationId: input.conv.id, sourceDeleted: false, edited: false };
      push(next);
      out.events.push({ type: 'updated', memory: next, before: ex, reason: 'correct' });
    } else {
      out.pending = { memoryId: ex.id, newValue: c.value, newDate: c.date, conversationId: input.conv.id, turnsLeft: PENDING_TURNS };
      out.events.push({ type: 'confirm-ask', memory: ex, newValue: c.value });
    }
    return;
  }

  if (c.kind === 'like' || c.kind === 'dislike') {
    const ex = bucket.find((m) => (m.kind === 'like' || m.kind === 'dislike') && norm(m.subject) === norm(c.subject) && !m.past);
    if (!ex) {
      push(fresh);
      out.events.push({ type: 'saved', memory: fresh });
    } else if (ex.kind === c.kind) out.events.push({ type: 'duplicate', memory: ex });
    else if (explicit) {
      const next: Memory = { ...ex, kind: c.kind, previousValue: ex.kind, updatedAt: input.now, sourceMessageId: input.messageId, sourceConversationId: input.conv.id };
      push(next);
      out.events.push({ type: 'updated', memory: next, before: ex, reason: 'correct' });
    } else {
      out.pending = { memoryId: ex.id, newValue: c.value, newKind: c.kind, conversationId: input.conv.id, turnsLeft: PENDING_TURNS };
      out.events.push({ type: 'confirm-ask', memory: ex, newValue: c.value });
    }
    return;
  }

  if (c.kind === 'schedule' || c.kind === 'plan') {
    const ex = bucket.find((m) => m.kind === c.kind && norm(m.subject) === norm(c.subject));
    if (ex && ex.date?.at === c.date?.at) out.events.push({ type: 'duplicate', memory: ex });
    else if (ex && c.correction) {
      const next: Memory = { ...ex, date: c.date, previousValue: ex.date?.label, updatedAt: input.now, sourceMessageId: input.messageId, sourceConversationId: input.conv.id };
      push(next);
      out.events.push({ type: 'updated', memory: next, before: ex, reason: 'correct' });
    } else {
      push(fresh);
      out.events.push({ type: 'saved', memory: fresh });
    }
    return;
  }

  const ex = bucket.find((m) => m.kind === c.kind && norm(m.subject) === norm(c.subject) && !m.past);
  if (ex) out.events.push({ type: 'duplicate', memory: ex });
  else {
    push(fresh);
    out.events.push({ type: 'saved', memory: fresh });
  }
}

/** 명시적 기억 요청 문장에서 저장할 후보를 만든다(구조화 실패 시 메모) */
function candidatesForRequest(text: string, now: number): Candidate[] {
  const found = extractCandidates(text, now);
  if (found.length) return found.map((c) => ({ ...c, sensitive: undefined }));
  const v = text.trim().replace(/\s+/g, ' ');
  if (v.length < 2) return [];
  return [{ kind: 'note', subject: '메모', value: v.length > MAX_NOTE ? `${v.slice(0, MAX_NOTE)}…` : v, correction: false, confidence: 1 }];
}

/**
 * 사용자 메시지 하나를 처리한다: 확인 응답 → 명령(삭제·요청·조회) → 자동 추출 순.
 * 순수 함수이며 저장·화면 반영은 호출자가 한다. 이 함수는 메시지당 한 번만 호출한다(재생성은 재추출하지 않는다).
 */
export function processUserMessage(input: ProcessInput): ProcessResult {
  const out: ProcessResult = { upserts: [], deletedIds: [], pending: input.pending, events: [] };
  setCharacterNames(input.callNames ?? []);
  const set = workingSet(input);
  const intent = detectIntent(input.text);

  // 확인 대기 중인 값 변경에 대한 응답
  if (out.pending && out.pending.conversationId === input.conv.id) {
    const p = out.pending;
    const ex = set.find((m) => m.id === p.memoryId);
    if (!ex) out.pending = null;
    else if (intent?.type === 'yes' || intent?.type === 'no') {
      out.pending = null;
      if (intent.type === 'yes') {
        const next: Memory = { ...ex, value: p.newKind ? ex.value : p.newValue, kind: p.newKind ?? ex.kind, date: p.newDate ?? ex.date, previousValue: p.newKind ? ex.kind : ex.value, updatedAt: input.now, sourceMessageId: input.messageId, sourceConversationId: input.conv.id };
        out.upserts.push(next);
        out.events.push({ type: 'confirm-applied', memory: next });
      } else out.events.push({ type: 'confirm-declined', memory: ex });
      return out;
    } else {
      out.pending = p.turnsLeft <= 1 ? null : { ...p, turnsLeft: p.turnsLeft - 1 };
    }
  }

  if (intent?.type === 'forget' || intent?.type === 'not-mine') {
    const target: ForgetTarget = intent.type === 'forget' ? intent.target : { kind: null, term: null, recent: true, all: false };
    const r = resolveForget(target, set, input);
    if (r === 'none') out.events.push({ type: 'forget-none' });
    else if (r.length === 1) {
      out.deletedIds.push(r[0]!.id);
      out.events.push({ type: 'forgotten', memory: r[0]! });
    } else out.events.push({ type: 'forget-ambiguous', candidates: r });
    return out;
  }

  if (intent?.type === 'query') {
    const live = set.filter((m) => !m.past);
    const q = intent.query;
    let found: Memory[];
    if (q.kind === 'all') found = live.slice().sort((a, b) => b.importance - a.importance || b.updatedAt - a.updatedAt);
    else if (q.kind === 'recent') found = resolveRecent(live, input);
    else if (q.kind === 'likes') found = live.filter((m) => m.kind === 'like');
    else if (q.kind === 'dislikes') found = live.filter((m) => m.kind === 'dislike');
    else if (q.kind === 'name') found = live.filter((m) => m.kind === 'name' || m.kind === 'nickname');
    else if (q.kind === 'term') {
      const k = norm(q.term);
      found = live.filter((m) => norm(m.subject).includes(k) || norm(m.value).includes(k) || k.includes(norm(m.subject)));
    } else if (q.kind === 'schedule') found = live.filter((m) => m.kind === 'schedule' || m.kind === 'plan');
    else found = live.filter((m) => m.kind === q.kind);
    for (const m of found.slice(0, 8)) out.upserts.push({ ...m, lastUsedAt: input.now });
    out.events.push({ type: 'query', query: q, found: found.slice(0, 8) });
    return out;
  }

  if (intent?.type === 'remember') {
    if (isSecret(input.text) || (intent.inline === null && input.prevUser && isSecret(input.prevUser.text))) {
      out.events.push({ type: 'refused', reason: 'secret' });
      return out;
    }
    const source = intent.inline ?? input.prevUser?.text;
    if (!source) {
      out.events.push({ type: 'remember-empty' });
      return out;
    }
    const cands = candidatesForRequest(source, input.now);
    if (!cands.length) {
      out.events.push({ type: 'remember-empty' });
      return out;
    }
    const sink: ProcessResult = { upserts: [], deletedIds: [], pending: out.pending, events: [] };
    for (const c of cands) upsert(c, 'request', input, set, sink);
    out.upserts.push(...sink.upserts);
    out.pending = sink.pending;
    const saved = sink.events.filter((e) => e.type === 'saved' || e.type === 'updated' || e.type === 'duplicate');
    for (const e of saved) {
      if (e.type === 'saved' || e.type === 'updated' || e.type === 'duplicate') out.events.push({ type: 'remember-ok', memory: e.memory });
    }
    return out;
  }

  // 일반 문장: 자동 추출
  const cands = extractCandidates(input.text, input.now);
  // "아 잠깐 사실 5월 12일이야"처럼 생일이라는 말 없이 날짜만 고치는 말: 바로 앞에서 생일을 다뤘을 때만 생일 정정으로 본다
  if (!cands.length && /(사실|아니|정정|헷갈|잘못)/.test(input.text) && !isNonAssertionBare(input.text)) {
    const md = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(input.text);
    const recentBirthday = resolveRecent(set.filter((m) => m.kind === 'birthday'), input)[0];
    if (md && recentBirthday) cands.push({ kind: 'birthday', subject: '생일', value: `${+md[1]!}월 ${+md[2]!}일`, correction: true, confidence: 0.8 });
  }
  for (const c of cands) {
    if (c.sensitive) {
      out.events.push({ type: 'skipped', reason: 'sensitive', kind: c.kind });
      continue;
    }
    if (!input.autoSave) {
      out.events.push({ type: 'skipped', reason: 'autosave-off', kind: c.kind });
      continue;
    }
    upsert(c, 'auto', input, set, out);
  }
  return out;
}

/** 적용 결과를 기억 목록에 반영한 새 목록 */
export function applyResult(list: readonly Memory[], r: Pick<ProcessResult, 'upserts' | 'deletedIds'>): Memory[] {
  const del = new Set(r.deletedIds);
  const up = new Map(r.upserts.map((m) => [m.id, m]));
  const next = list.filter((m) => !del.has(m.id)).map((m) => up.get(m.id) ?? m);
  for (const m of r.upserts) if (!list.some((x) => x.id === m.id)) next.push(m);
  return next;
}

export const memoryKinds = (list: readonly Memory[], kind: MemoryKind) => list.filter((m) => m.kind === kind && !m.past);
