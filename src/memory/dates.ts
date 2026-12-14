import type { MemoryDate } from './types';

const DAY = 86_400_000;
const startOfDay = (ms: number) => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const addDays = (ms: number, n: number) => {
  const d = new Date(ms);
  d.setDate(d.getDate() + n);
  return d.getTime();
};
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 날짜 표현 정규식 조각(캡처 그룹 없음). 일정 추출 규칙이 이 조각을 재사용한다. */
export const DATE_SRC =
  '(?:오늘(?:\\s*(?:밤|저녁|오후|아침))?|내일(?:\\s*(?:밤|저녁|오후|아침))?|모레|글피|이번\\s*주말|다음\\s*주말|이번\\s*주|다음\\s*주|주말|다음\\s*달|이번\\s*달|(?:이번|다음)?\\s*[월화수목금토일]요일|\\d{1,2}\\s*월\\s*\\d{1,2}\\s*일|\\d{1,2}\\s*일)';

/** 날짜 표현을 현재 시각 기준 절대 날짜로 바꾼다. 해석할 수 없으면 null */
export function parseDate(label: string, now: number): MemoryDate | null {
  const t = label.trim().replace(/\s+/g, ' ');
  const today = startOfDay(now);
  const dow = new Date(today).getDay();
  const md = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t);
  if (md) {
    const month = +md[1]!;
    const day = +md[2]!;
    if (month < 1 || month > 12 || day < 1 || day > daysIn(month)) return null;
    // 올해 날짜가 이미 지났으면 내년으로
    const y = new Date(today).getFullYear();
    let at = new Date(y, month - 1, day).getTime();
    if (at < today - 30 * DAY) at = new Date(y + 1, month - 1, day).getTime();
    return { label: t, at, month, day };
  }
  const d1 = /^(\d{1,2})\s*일$/.exec(t);
  if (d1) {
    const day = +d1[1]!;
    if (day < 1 || day > 31) return null;
    const d = new Date(today);
    let at = new Date(d.getFullYear(), d.getMonth(), day).getTime();
    if (at < today) at = new Date(d.getFullYear(), d.getMonth() + 1, day).getTime();
    return { label: t, at, day };
  }
  if (t.startsWith('오늘')) return { label: t, at: today };
  if (t.startsWith('내일')) return { label: t, at: addDays(today, 1) };
  if (t === '모레') return { label: t, at: addDays(today, 2) };
  if (t === '글피') return { label: t, at: addDays(today, 3) };
  if (/^이번\s*주말$|^주말$/.test(t)) return { label: t, at: addDays(today, (6 - dow + 7) % 7) };
  if (/^다음\s*주말$/.test(t)) return { label: t, at: addDays(today, ((6 - dow + 7) % 7) + 7) };
  if (/^이번\s*주$/.test(t)) return { label: t, at: addDays(today, Math.max(0, 1 - dow) ) };
  if (/^다음\s*주$/.test(t)) return { label: t, at: addDays(today, ((8 - dow) % 7) || 7) };
  if (/^이번\s*달$/.test(t)) return { label: t, at: today };
  if (/^다음\s*달$/.test(t)) {
    const d = new Date(today);
    return { label: t, at: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() };
  }
  const wd = /^(이번|다음)?\s*([월화수목금토일])요일$/.exec(t);
  if (wd) {
    const target = WEEKDAYS.indexOf(wd[2]!);
    let diff = (target - dow + 7) % 7;
    if (wd[1] === '다음') diff += 7;
    else if (diff === 0 && !wd[1]) diff = 7; // "금요일"을 금요일에 말하면 다음 금요일
    return { label: t, at: addDays(today, diff) };
  }
  return null;
}

const daysIn = (month: number) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;

/** "5월 10일" 같은 표시용 문자열 */
export const formatMonthDay = (month: number, day: number) => `${month}월 ${day}일`;

/** 일정과 오늘의 관계: upcoming(오늘 포함 이후) / past(지남). 날짜를 모르면 unknown */
export function relation(date: MemoryDate | undefined, now: number): 'upcoming' | 'past' | 'unknown' {
  if (!date?.at) return 'unknown';
  return date.at >= startOfDay(now) ? 'upcoming' : 'past';
}

/** 며칠 지났는지/남았는지(오늘=0, 지남은 음수) */
export const daysUntil = (date: MemoryDate | undefined, now: number): number | null => (date?.at ? Math.round((date.at - startOfDay(now)) / DAY) : null);
