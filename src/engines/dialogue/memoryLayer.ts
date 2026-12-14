import { relation, daysUntil } from '@/memory/dates';
import { visibleMemories } from '@/memory/policy';
import { KIND_LABEL, type Memory, type MemoryEvent } from '@/memory/types';
import type { Emotion } from '@/types';
import type { TopicId } from './context';
import { TOPICS } from './context';

/** 캐릭터별 템플릿 파일(characters/<id>/dialogues/memory-templates.json)의 모양 */
export interface TemplateLine {
  text: string;
  emotion: Emotion;
}
export type MemoryTemplates = Readonly<Record<string, readonly TemplateLine[]>>;

const hasBatchim = (w: string) => {
  const ch = w.trim().slice(-1);
  const code = ch.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return /[1368lmnr]/i.test(ch);
  return (code - 0xac00) % 28 !== 0;
};
const isRieul = (w: string) => ((w.trim().slice(-1).charCodeAt(0) - 0xac00) % 28) === 8;

/** 조사 쌍을 단어에 맞게 고른다 */
export function josa(word: string, pair: string): string {
  const b = hasBatchim(word);
  switch (pair) {
    case '은는': return b ? '은' : '는';
    case '이가': return b ? '이' : '가';
    case '을를': return b ? '을' : '를';
    case '과와': return b ? '과' : '와';
    case '이라': return b ? '이라' : '라';
    case '으로': return b && !isRieul(word) ? '으로' : '로';
    case '에': return '에';
    default: return b || isRieul(word) ? pair[0]! : pair[1]!;
  }
}

/**
 * 템플릿을 채운다. 필요한 slot이 하나라도 비어 있거나 처리되지 않은 {…}가 남으면 null — 값이 없는 템플릿은 선택하지 않으며
 * 치환되지 않은 변수가 화면에 나가지 않는다.
 */
export function renderTemplate(text: string, slots: Readonly<Record<string, string | undefined>>): string | null {
  let missing = false;
  const out = text.replace(/\{([a-zA-Z]+)(?:\|([^}]+))?\}/g, (_m, name: string, pair?: string) => {
    const v = slots[name]?.trim();
    if (!v) {
      missing = true;
      return '';
    }
    return pair ? v + (pair === '에' ? '에' : josa(v, pair)) : v;
  });
  if (missing || /[{}]/.test(out)) return null;
  return out.replace(/\s+/g, ' ').trim();
}

export function pickTemplate(templates: MemoryTemplates, key: string, slots: Readonly<Record<string, string | undefined>>, rng: () => number, avoid: readonly string[] = []): { text: string; emotion: Emotion } | null {
  const lines = templates[key];
  if (!lines?.length) return null;
  const rendered = lines.map((l) => ({ text: renderTemplate(l.text, slots), emotion: l.emotion })).filter((x): x is { text: string; emotion: Emotion } => !!x.text);
  if (!rendered.length) return null;
  const fresh = rendered.filter((r) => !avoid.includes(r.text));
  const pool = fresh.length ? fresh : rendered;
  return pool[Math.floor(rng() * pool.length)]!;
}

/** 기억을 응답에 쓸 짧은 표현으로 */
export function display(m: Memory): string {
  switch (m.kind) {
    case 'schedule':
    case 'plan':
      return [m.date?.label, m.value].filter(Boolean).join(' ');
    case 'like':
    case 'dislike':
    case 'hobby':
    case 'interest':
      return m.subject;
    default:
      return m.value;
  }
}

const joinList = (items: string[]) => items.slice(0, 4).join(', ');

export interface MemoryAnswer {
  key: string;
  slots: Record<string, string | undefined>;
  /** 응답에 쓴 기억 id(마지막 사용 시각·진단용) */
  used: string[];
  /** 진단용 설명 */
  note: string;
}

/** 명령성 이벤트(조회·삭제·정정·기억 요청·확인)가 있으면 그에 맞는 응답 키와 slot을 정한다. 없으면 null */
export function answerFor(events: readonly MemoryEvent[]): MemoryAnswer | null {
  const pastShift = events.find((e) => e.type === 'updated' && e.reason === 'past');
  if (pastShift) {
    const saved = events.find((e) => e.type === 'saved' || e.type === 'duplicate');
    const cur = saved && 'memory' in saved ? saved.memory : null;
    if (cur) return { key: 'correct.past', slots: { value: cur.subject }, used: [], note: '취향 변화: 예전 취향을 지난 것으로 표시' };
  }
  for (const e of events) {
    switch (e.type) {
      case 'confirm-applied':
        return { key: 'confirm.applied', slots: { value: display(e.memory) }, used: [], note: '확인 후 변경 적용' };
      case 'confirm-declined':
        return { key: 'confirm.declined', slots: {}, used: [], note: '확인 후 변경 취소' };
      case 'confirm-ask': {
        if ((e.memory.kind === 'like' || e.memory.kind === 'dislike') && e.memory.subject === e.newValue)
          return { key: 'confirm.ask.switch', slots: { subject: e.memory.subject, previous: e.memory.kind === 'like' ? '좋아하는' : '싫어하는', to: e.memory.kind === 'like' ? '싫어하는' : '좋아하는' }, used: [], note: '취향이 반대로 말해져 확인을 요청' };
        return { key: 'confirm.ask', slots: { previous: display(e.memory), value: e.newValue }, used: [], note: '기존 값과 달라 덮어쓰지 않고 확인을 요청' };
      }
      case 'updated':
        if (e.reason === 'correct') {
          if (e.memory.kind === 'like' || e.memory.kind === 'dislike') return { key: 'correct.switch', slots: { subject: e.memory.subject, value: e.memory.kind === 'like' ? '좋아하는' : '싫어하는' }, used: [], note: '취향 정정 반영' };
          return { key: 'correct.ok', slots: { subject: KIND_LABEL[e.memory.kind], value: display(e.memory) }, used: [], note: '정정 반영' };
        }
        break;
      case 'forgotten':
        return { key: 'forget.ok', slots: { value: display(e.memory) }, used: [], note: '삭제 요청 처리' };
      case 'forget-none':
        return { key: 'forget.none', slots: {}, used: [], note: '삭제 대상 없음' };
      case 'forget-ambiguous':
        return { key: 'forget.ambiguous', slots: { list: joinList(e.candidates.map(display)) }, used: [], note: '삭제 대상이 여러 개라 되물음' };
      case 'remember-empty':
        return { key: 'remember.empty', slots: {}, used: [], note: '기억 요청이지만 저장할 내용 없음' };
      case 'refused':
        return { key: 'remember.secret', slots: {}, used: [], note: '비밀 정보라 저장 거절' };
      case 'remember-ok':
        return { key: 'remember.ok', slots: { value: display(e.memory) }, used: [], note: '기억 요청 저장' };
      case 'query':
        return queryAnswer(e);
      default:
        break;
    }
  }
  return null;
}

function queryAnswer(e: Extract<MemoryEvent, { type: 'query' }>): MemoryAnswer {
  const q = e.query.kind;
  const f = e.found;
  const used = f.map((m) => m.id);
  const items = f.map(display);
  if (q === 'all') return f.length ? { key: 'recall.all.found', slots: { list: joinList(items) }, used, note: '전체 기억 조회' } : { key: 'recall.all.none', slots: {}, used, note: '조회: 기억 없음' };
  if (q === 'recent') return f.length ? { key: 'recall.recent.found', slots: { value: display(f[0]!) }, used, note: '방금 말한 기억 조회' } : { key: 'recall.recent.none', slots: {}, used, note: '조회: 최근 기억 없음' };
  if (q === 'likes' || q === 'dislikes') return f.length ? { key: `recall.${q}.found`, slots: { list: joinList(items) }, used, note: `${q} 조회` } : { key: `recall.${q}.none`, slots: {}, used, note: `${q} 조회: 없음` };
  if (q === 'term') return f.length ? { key: 'recall.term.found', slots: { list: joinList(items), term: e.query.kind === 'term' ? e.query.term : undefined }, used, note: '단어로 기억 조회' } : { key: 'recall.term.none', slots: { term: e.query.kind === 'term' ? e.query.term : undefined }, used, note: '단어로 기억 조회: 없음' };
  const specific = ['name', 'birthday', 'hobby', 'job', 'schedule'].includes(q);
  if (specific) {
    const k = `recall.${q}`;
    const slot = q === 'name' ? { value: (f.find((m) => m.kind === 'nickname') ?? f[0])?.value } : { value: items[0], list: joinList(items) };
    return f.length ? { key: `${k}.found`, slots: slot, used, note: `${q} 조회` } : { key: `${k}.none`, slots: {}, used, note: `${q} 조회: 없음` };
  }
  const label = KIND_LABEL[q as Memory['kind']] ?? '그 정보';
  return f.length ? { key: 'recall.generic.found', slots: { kindLabel: label, list: joinList(items) }, used, note: `${q} 조회` } : { key: 'recall.generic.none', slots: { kindLabel: label }, used, note: `${q} 조회: 없음` };
}

/** 일반 문장에서 새로 저장된 기억(저장 확인 응답·덧붙임에 쓴다) */
export function savedMemory(events: readonly MemoryEvent[]): Memory | null {
  for (const e of events) if (e.type === 'saved') return e.memory;
  return null;
}

export const savedKey = (m: Memory): { key: string; slots: Record<string, string | undefined> } => ({
  key: `saved.${m.kind}`,
  slots: { value: m.value, subject: m.subject, when: m.date?.label, title: m.value },
});

/** 짧은 확인 덧붙임이 필요한 종류(생일·일정·계획). 나머지는 조용히 저장한다 */
export const ACK_KINDS: ReadonlySet<Memory['kind']> = new Set(['birthday', 'schedule', 'plan']);

const HALF_DAY = 12 * 3600_000;
const WEEK = 7;

/**
 * 인사에 덧붙일 일정 후속 문장. 곧 있을 일정(오늘~3일) 또는 지난 일정(1~7일 전, 아직 안 물어본 것)을 고른다.
 * 같은 기억을 12시간 안에 다시 언급하지 않고, 지난 일정은 한 번만 묻는다.
 */
export function scheduleFollowup(visible: readonly Memory[], now: number): MemoryAnswer | null {
  const cands = visible
    .filter((m) => (m.kind === 'schedule' || m.kind === 'plan') && m.date?.at && !(m.lastUsedAt && now - m.lastUsedAt < HALF_DAY))
    .map((m) => ({ m, rel: relation(m.date, now), d: daysUntil(m.date, now)! }))
    .filter((x) => (x.rel === 'upcoming' && x.d <= 3) || (x.rel === 'past' && x.d >= -WEEK && !(x.m.lastUsedAt && x.m.lastUsedAt >= x.m.date!.at!)))
    .sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
  const top = cands[0];
  if (!top) return null;
  const m = top.m;
  const title = m.kind === 'plan' ? m.value : m.value;
  if (top.rel === 'past') return { key: 'schedule.past', slots: { title }, used: [m.id], note: '지난 일정 후속' };
  return top.d === 0 ? { key: 'schedule.today', slots: { title }, used: [m.id], note: '오늘 일정 후속' } : { key: 'schedule.soon', slots: { when: m.date!.label, title }, used: [m.id], note: '곧 있을 일정 후속' };
}

export const visibleFor = (all: readonly Memory[], speakerId: string, conv: { id: string; kind: 'direct' | 'group' }) => visibleMemories(all, { speakerId, conversationId: conv.id, kind: conv.kind });

export const topicLabel = (t: TopicId | null) => (t ? TOPICS[t].label : undefined);
