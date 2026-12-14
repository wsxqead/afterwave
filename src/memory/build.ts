import { parseDate, formatMonthDay } from './dates';
import type { Memory, MemoryKind, MemoryScope } from './types';

let seq = 0;
export const newMemoryId = () => `mem-${Date.now().toString(36)}-${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export interface ManualDraft {
  kind: MemoryKind;
  value: string;
  scope: MemoryScope;
  characterId?: string;
  /** 생일·일정·계획의 날짜 표현("5월 10일", "내일") */
  dateText?: string;
}

/** 기억 관리 화면에서 직접 입력한 값을 Memory로. 문제가 있으면 오류 문구 */
export function buildManualMemory(d: ManualDraft, now: number, existing?: Memory): Memory | string {
  const value = d.value.trim().replace(/\s+/g, ' ');
  if (!value) return '내용을 입력해 주세요.';
  if (value.length > 120) return '내용이 너무 길어요(120자 이내).';
  if (d.scope === 'character' && !d.characterId) return '캐릭터를 골라 주세요.';
  let date: Memory['date'];
  let shown = value;
  let subject = value;
  if (d.kind === 'birthday') {
    const md = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(value);
    const parsed = md ? parseDate(`${md[1]}월 ${md[2]}일`, now) : null;
    if (!md || !parsed) return '생일은 "5월 10일"처럼 입력해 주세요.';
    shown = formatMonthDay(+md[1]!, +md[2]!);
    subject = '생일';
    date = { ...parsed, at: undefined };
  } else if (d.kind === 'schedule' || d.kind === 'plan') {
    const label = d.dateText?.trim();
    if (label) {
      const parsed = parseDate(label, now);
      if (!parsed) return '날짜는 "내일", "다음 주", "12월 25일"처럼 입력해 주세요.';
      date = parsed;
    }
  } else if (d.kind === 'name' || d.kind === 'nickname' || d.kind === 'job' || d.kind === 'school') {
    subject = d.kind === 'name' ? '이름' : d.kind === 'nickname' ? '호칭' : d.kind === 'job' ? '직업' : '학교';
  }
  const scope: MemoryScope = d.kind === 'name' || d.kind === 'nickname' ? 'user' : d.scope;
  const base: Memory = existing ?? { id: newMemoryId(), kind: d.kind, subject, value: shown, scope, source: 'manual', confidence: 1, importance: 2, createdAt: now, updatedAt: now };
  const out: Memory = {
    ...base,
    kind: d.kind,
    subject,
    value: shown,
    scope,
    characterId: scope === 'character' ? d.characterId : undefined,
    conversationId: scope === 'conversation' ? base.conversationId : undefined,
    date,
    updatedAt: now,
    ...(existing ? { edited: true } : {}),
  };
  return out;
}
