import { extractUserName } from '@/engines/dialogue/normalize';
import { DATE_SRC, formatMonthDay, parseDate } from './dates';
import type { MemoryDate, MemoryKind, RecallQuery } from './types';

/**
 * 규칙 기반 기억 추출(외부 AI 없음). **명시적인 1인칭 서술**만 뽑고, 의심스러우면 뽑지 않는다.
 * 지원 표현과 한계는 docs/04 「자동 기억 추출 지원 범위」 참고.
 */
export interface Candidate {
  kind: MemoryKind;
  subject: string;
  value: string;
  category?: string;
  date?: MemoryDate;
  /** "사실", "정정", "이제는"처럼 이전 말을 고치는 표지가 있음 */
  correction: boolean;
  /** "예전에는 X를 좋아했는데 요즘은 Y"에서 X(지금은 아닌 취향) */
  pastSubject?: string;
  confidence: number;
  /** 자동 저장하지 않는 정보(건강·종교 …). 명시적 요청일 때만 저장 */
  sensitive?: boolean;
}

export type Intent =
  | { type: 'forget'; target: ForgetTarget }
  | { type: 'remember'; inline: string | null }
  | { type: 'query'; query: RecallQuery }
  | { type: 'not-mine' } // "그건 내 이야기가 아니라 친구 이야기야"
  | { type: 'yes' }
  | { type: 'no' };

export interface ForgetTarget {
  /** 종류 단어로 특정("생일 잊어줘") */
  kind: MemoryKind | null;
  /** 값/주제 단어로 특정("커피 기억하지 마") */
  term: string | null;
  /** "그거/방금/아까 말한 거"처럼 직전 기억을 가리킴 */
  recent: boolean;
  /** "전부/다"처럼 범위가 넓음 → 임의로 지우지 않는다 */
  all: boolean;
}

const SECRET = /(비밀번호|패스워드|암호|비번|카드\s*번호|카드번호|주민\s*(?:등록)?\s*번호|계좌\s*번호|계좌번호|cvc|otp|인증\s*번호|보안\s*코드)/i;
const PERSONAL = /(병원|진료|수술|진단|우울|불안장애|공황|암\s|질병|약\s*먹|복용|종교|교회|성당|절에|정당|투표|대출|빚|연봉|월급|이혼|임신|전화번호|주소|집\s*주소|연락처)/;

const THIRD_PARTY = /(^|\s)(친구|엄마|아빠|어머니|아버지|부모님|동생|형|누나|언니|오빠|걔|그\s*사람|그\s*애|남친|여친|남자친구|여자친구|선생님|사장님|상사|동료|애인|할머니|할아버지|삼촌|이모|고모|와이프|남편|아내|우리\s*(?:엄마|아빠|애|아이|딸|아들|강아지|고양이|팀장|팀)|옆\s*집|이웃|룸메|그녀|그는|그가)(?:가|이|는|은|도|한테|네|의|들)?(?=\s|$)/;
const SECOND_PERSON = /(^|\s)(너|넌|너는|너도|니가|네가|너를|너한테|당신)(?=\s|$)/;
/** 캐릭터 이름(콘텐츠가 정함)을 주어로 한 문장은 사용자 정보가 아니다. 호출자가 이번 대화의 캐릭터 이름을 넘긴다. */
let extraNames: RegExp | null = null;
export function setCharacterNames(names: readonly string[]): void {
  const alt = names.filter(Boolean).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  extraNames = alt ? new RegExp(`(^|\\s)(?:${alt})(?:는|도|가|야|아)?(?=\\s|$)`) : null;
}
const HEDGE = /(아마|어쩌면|인\s*것\s*같|한\s*것\s*같|일지도|ㄹ지도|할지도|모르겠|잘\s*모르|인가\s*봐|는\s*듯|한\s*듯|같기도|인지도)/;
const JOKE = /(농담|장난으로|구라|뻥이야|뻥임|거짓말이야|웃자고)/;
const HYPO = /(만약|만일|가령|혹시)|(?:하|으|이|았|었|겠)면\s*(?:좋|어떨|어때|될|돼|안\s*돼)|(?:한다면|이라면|다면)\s*(?:어|좋|\?|$)/;
const HEARSAY = /(?:래|대|더라|던데|다던데|라던데|다더라)\s*$/;
const QUOTE = /["“”'‘’「」『』]|(?:라고|이라고|다고)\s*(?:했|말했|하더라|그러더라|그랬|써|적)/;

const STOP_VALUES = new Set(['그', '이', '저', '그거', '이거', '저거', '그것', '이것', '저것', '거', '것', '너', '걔', '뭐', '뭔가', '아무거나', '다', '전부', '모든', '나', '내', '우리', '그냥', '진짜', '정말', '사람', '사람들', '여기', '거기', '이런', '그런', '저런',
  // 상대(캐릭터)에게 하는 말("널 좋아해")은 사용자 취향이 아니다(Phase 5-4)
  '널', '너를', '너도', '네가', '니가', '당신', '당신을', '자기', '그대', '그대를', '너희']);

const FOOD = /(밥|라면|피자|치킨|떡볶이|고기|삼겹살|초밥|스시|파스타|햄버거|김치|국수|냉면|짜장면|짬뽕|족발|곱창|샐러드|빵|케이크|초콜릿|아이스크림|과일|딸기|사과|수박|매운|단\s*음식|음식|디저트|과자|감자튀김|스테이크|카레|비빔밥|만두|순대)/;
const DRINK = /(커피|차$|녹차|홍차|우유|주스|콜라|사이다|맥주|소주|와인|술|탄산|라떼|아메리카노|물$|음료|버블티|밀크티|에이드|스무디)/;

function category(subject: string): string | undefined {
  if (DRINK.test(subject)) return 'drink';
  if (FOOD.test(subject)) return 'food';
  return undefined;
}

export const NOUN_END_I = /(?:고양이|아이|놀이|나이|길이|높이|넓이|깊이|먹이|호랑이|강아지|사이|파이|하이|라이|아이돌|새우|김치)$/;
/** 값 끝의 조사를 떼고 정돈. 쓸 수 없는 값이면 null */
/** "초밥이 아니라 우동" 같은 정정 표현에서 실제 값(우동)만 남긴다 */
function afterNotBut(v: string): { value: string; fix: boolean } {
  const m = /^(.+?)(?:이|가|은|는)?\s*아니(?:라|고)\s+(.+)$/.exec(v.trim());
  return m ? { value: m[2]!, fix: true } : { value: v, fix: false };
}

export function cleanValue(v: string): string | null {
  // "빵 얘기 하자 난 소금빵"처럼 화제 뒤에 1인칭 서술이 이어지면 그 뒤만 값으로 본다
  v = v.replace(/^.*\s(?:난|나는|저는|전|내가)\s+(?=\S)/, '');
  let s = v.trim().replace(/^(?:내가|나는|난|나|저는|전|제가|근데|그리고|그냥|요즘은|요즘|사실|진짜|정말|엄청|완전|너무|되게|아주|굉장히|제일|가장|꽤|특히|원래|항상)\s+/g, '').trim();
  for (let i = 0; i < 2; i++) s = s.replace(/^(?:내가|나는|난|나|저는|전|제가|근데|사실|요즘|진짜|정말|엄청|완전|너무|되게|아주|굉장히|제일|가장|꽤|특히|더)\s+/g, '').trim();
  s = s.replace(/^(?:영화|음악|음식|운동|게임|노래|과일|색|색깔|계절|동물|책|드라마|술|음료|디저트|장르)(?:은|는|로는|으로는)\s+/, '');
  s = s.replace(/\s*(?:을|를|은|는|도|만)\s*$/g, '').trim();
  // 이/가는 명사의 일부일 수 있다(고양이·아이). 대표 명사는 그대로 두고, 나머지는 조사로 보고 뗀다(휴리스틱)
  if (!NOUN_END_I.test(s)) s = s.replace(/(?<=[가-힣]{2})\s*(?:이|가)\s*$/g, '').replace(/(?<=[가-힣])가\s*$/g, (m, off, str) => (str.length > 2 ? '' : m)).trim();
  if (!s) return null;
  if (s.length > 16 || STOP_VALUES.has(s)) return null;
  if (/[?!]/.test(s)) return null;
  // 문장 조각(요청·화제 전환)은 취향 값이 아니다
  if (/(하자|해\s?줘|얘기|이야기|할래|하고\s?싶)/.test(s)) return null;
  return s;
}

/** 값이 "~하는 거"면 "~하기"로 바꿔 취미로 본다 */
function toGerund(v: string): string | null {
  const m = /^(.*?(?:하|보|듣|치|타|그리|읽|모으|만들|뜨|굽|달리|찍|부르|걷|먹|마시|즐기))는\s*(?:거|걸|것|게)$/.exec(v);
  return m ? `${m[1]}기` : null;
}

/** 문장 분리 */
export function splitSentences(text: string): string[] {
  // 문장 끝의 ?는 질문 판별에 쓰므로 남긴다
  const cleaned = text.replace(/[ㅋㅎ]{2,}|[ㅠㅜ]{2,}/g, ' ');
  const out: string[] = [];
  for (const chunk of cleaned.match(/[^.!?？！~\n]+[.!?？！~]*/g) ?? []) {
    for (const part of chunk.split(/(?<=는데|인데|지만|은데|좋아하고|싫어하고|이고|이며|하며)\s+(?=[가-힣])/)) if (part.trim()) out.push(part.trim().replace(/[.!~]+$/g, ''));
  }
  return out;
}

const isQuestion = (s: string, _original: string) =>
  /[?？]\s*$/.test(s) ||
  /(?:^|\s)(?:뭐|뭘|무슨|어떤|누구|언제|어디|왜|어떻게|몇)(?:\s|$)/.test(s) ||
  /(?:니|냐|나요|까|까요|ㄹ래|할래|해줄래|줄래|있니|있어요|있나|인가요|일까|맞지|맞아)$/.test(s) ||
  /(?:좋아해|싫어해|있어|없어|먹어|마셔|해)\s*(?:\?|？)/.test(s);

/** 후보 추출을 막는 문장인가(질문·가정·인용·전해 들은 말·농담·추측·제3자·2인칭 주어) */
export function isNonAssertion(s: string, original = s): boolean {
  if (isQuestion(s, original)) return true;
  if (HYPO.test(s) && !/라면\s*(?:을|를|은|는|이|가)?\s*(?:좋아|싫어|자주|먹)/.test(s)) return true;
  if (QUOTE.test(s) && !/라고\s*(?:좀\s*)?불러/.test(s)) return true;
  if (HEARSAY.test(s) || JOKE.test(s) || HEDGE.test(s)) return true;
  if (THIRD_PARTY.test(s) || SECOND_PERSON.test(s) || (extraNames?.test(s) ?? false)) return true;
  return false;
}

const CORRECTION = /(^|\s)(사실|정정|수정할게|수정하면|잘못\s*말했|잘못\s*알려|틀렸|아니\s*(?:야|고|,)?|아냐|이제는|이젠|알고\s*보니|바뀌었|바꿨|바뀌|미뤄|연기|당겨|변경)/;

/** 이름·호칭으로 저장하지 않는 말(대명사·일반어). "당신이라고 불러 줘"를 호칭으로 저장하면 "당신님"처럼 어색한 호칭이 된다. */
const NOT_NAMES = new Set(['그냥', '나', '너', '뭐', '응', '네', '아니', '진짜', '정말', '여행자', '사람', '학생', '당신', '자기', '그대', '저', '님', '씨', '야', '이름', '호칭', '별명', '어자', '방랑자', '의인', '어자님']);

const EVENTS = '시험|중간고사|기말고사|모의고사|면접|발표|약속|예약|회의|미팅|수업|과제\\s*마감|마감|공연|콘서트|결혼식|출장|데이트|모임|파티|운동회|여행|캠프|대회|시합|경기|소개팅|오디션|팀플|제출|회식|이사|스터디|세미나|워크숍|졸업식|입학식';
const SCHEDULE_TAIL = '(?:있어|있는데|있거든|있어서|있다|있고|잡혀\\s*있어|잡혔어|예정이야|예정이에요|예정인데|이야|야|인데|거든|이라서|이어서|이에요|예요|임|있음|이거든)';

/** 문장 하나에서 후보를 뽑는다. 해당 없으면 빈 배열 */
export function extractSentence(raw: string, now: number): Candidate[] {
  const s = raw.trim().replace(/\s+/g, ' ');
  if (!s) return [];
  const out: Candidate[] = [];
  const correction = CORRECTION.test(s);
  const sensitive = PERSONAL.test(s);
  const push = (c: Omit<Candidate, 'correction' | 'confidence' | 'sensitive'> & { confidence?: number; correction?: boolean }) =>
    out.push({ correction, confidence: 0.8, sensitive: sensitive || undefined, ...c });

  // 호칭: "X라고 불러 줘" (인용 필터보다 먼저)
  const nick = /([가-힣A-Za-z0-9]{1,8}?)(?:이?라고|라고)\s*(?:좀\s*)?불러\s*(?:줘|주세요|줄래|주라|줘요)/.exec(s);
  if (nick && !SECOND_PERSON.test(s.replace(nick[0], '')) && !NOT_NAMES.has(nick[1]!)) {
    push({ kind: 'nickname', subject: '호칭', value: nick[1]!, confidence: 0.9 });
    return out;
  }
  if (isNonAssertion(s, raw)) return [];

  // 생일
  const bd = /(?:내\s*)?생일(?:은|이|도|엔)?\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일|(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:이|은|에)?\s*(?:내\s*)?생일/.exec(s);
  if (bd) {
    const month = +(bd[1] ?? bd[3]!);
    const day = +(bd[2] ?? bd[4]!);
    const date = parseDate(`${month}월 ${day}일`, now);
    if (date) push({ kind: 'birthday', subject: '생일', value: formatMonthDay(month, day), date: { ...date, at: undefined }, confidence: 0.95 });
    return out;
  }

  // 이름
  // "고양이 이름은 보리야"처럼 다른 대상의 이름이 아니라 내 이름일 때만
  const ownName = !/이름/.test(s) || /(?:^|\s)(?:내|제|저의|나의)\s*이름|^이름/.test(s) || /(?:저는|나는|난|전)\s*[가-힣A-Za-z0-9]{1,8}\s*(?:이?라고)/.test(s);
  const nm = ownName ? extractUserName(s) : null;
  if (nm && !NOT_NAMES.has(nm)) {
    push({ kind: 'name', subject: '이름', value: nm, confidence: 0.9 });
    return out;
  }

  // 일정: "내일 시험이 있어", "시험이 내일이야"
  const ev = new RegExp(`(${DATE_SRC})\\s*(?:에|엔|은|는|도)?\\s*(?:[가-힣A-Za-z0-9]{0,6}\\s)?[가-힣]{0,4}(${EVENTS})(?:이|가|은|는|도|을|를)?\\s*${SCHEDULE_TAIL}`).exec(s);
  const ev2 = ev ? null : new RegExp(`(${EVENTS})(?:이|가|은|는)?\\s*(${DATE_SRC})(?:에|이야|야|인데|이에요|예요)?\\s*(?:$|이야|야|인데|거든|이에요|예요)`).exec(s);
  const evt = ev ?? ev2;
  if (evt) {
    const dateLabel = ev ? evt[1]! : evt[2]!;
    const title = (ev ? evt[2]! : evt[1]!).replace(/\s+/g, ' ');
    const date = parseDate(dateLabel, now);
    if (date) {
      push({ kind: /여행|캠프|출장/.test(title) ? 'plan' : 'schedule', subject: title, value: title, date, confidence: 0.85 });
      return out;
    }
  }
  // 계획: "다음 주에 부산에 가", "내일 서울로 여행 가"
  const trip = new RegExp(`(${DATE_SRC})\\s*(?:에|엔|은|는)?\\s*([가-힣A-Za-z]{1,8}?)(?:에|으로|로)\\s*(?:여행\\s*|놀러\\s*|출장\\s*)?(?:가(?:는데|거든|야|요)?|갈\\s*거야|갈\\s*예정|갈\\s*건데|갈거야|가려고|간다|갑니다|가기로)`).exec(s);
  if (trip) {
    const date = parseDate(trip[1]!, now);
    const place = trip[2]!;
    if (date && !STOP_VALUES.has(place) && !DATE_WORDS.test(place)) {
      push({ kind: 'plan', subject: `${place} 방문`, value: `${place}에 가는 일`, category: 'place', date, confidence: 0.8 });
      return out;
    }
  }
  const agree = new RegExp(`(${DATE_SRC})\\s*(?:에|엔)?\\s*(.{1,10}?)(?:하기로\\s*했|만나기로\\s*했|보기로\\s*했|가기로\\s*했)`).exec(s);
  if (agree) {
    const date = parseDate(agree[1]!, now);
    const what = cleanValue(agree[2]!);
    if (date && what) {
      push({ kind: 'plan', subject: what, value: what, date, confidence: 0.75 });
      return out;
    }
  }

  // 취미
  const hobby = /취미(?:는|가|도)?\s*(.{1,14}?)\s*(?:이?야|이에요|예요|입니다|임|이지|거든|이거든)(?:\s|$)/.exec(s) ?? /(.{1,14}?)(?:이|가)?\s*(?:내\s*)?취미(?:야|예요|거든|임|이야|입니다)$/.exec(s);
  if (hobby) {
    const v = cleanValue(hobby[1]!);
    if (v) {
      push({ kind: 'hobby', subject: v, value: v, confidence: 0.9 });
      return out;
    }
  }
  // 관심사
  const intr = /(?:요즘|최근|요새)?\s*(.{1,14}?)(?:에|이|가)\s*(?:푹\s*)?(?:관심(?:이)?\s*(?:많아|있어|생겼어|가|가는데)|빠져\s*(?:있어|있는데|서|버렸어|살아)|빠졌어|꽂혀\s*(?:있어|서|버렸어|있는데))/.exec(s);
  if (intr) {
    const v = cleanValue(intr[1]!);
    if (v) {
      push({ kind: 'interest', subject: v, value: v, category: category(v), confidence: 0.8 });
      return out;
    }
  }
  // 직업·학교
  const job = /(?:^|\s)(대학원생|대학생|고등학생|중학생|초등학생|학생|직장인|회사원|취준생|프리랜서|개발자|디자이너|선생님|교사|간호사|공무원|군인|주부|자영업자|작가|연구원|엔지니어|사업가|의사|변호사|취업\s*준비생)\s*(?:이야|이에요|예요|입니다|임|인데|이거든|이고|이라서|야)(?:\s|$)/.exec(s);
  if (job) {
    push({ kind: 'job', subject: '직업', value: job[1]!.replace(/\s+/g, ''), confidence: 0.85 });
    return out;
  }
  const comp = /(?:^|\s)회사(?:에|를)?\s*(?:다녀(?!와|왔|올)|다니고\s*있어|다니는데|다닌다|다녀서)/.exec(s);
  if (comp) {
    push({ kind: 'job', subject: '직업', value: '회사원', confidence: 0.7 });
    return out;
  }
  const school = /([가-힣A-Za-z0-9 ]{1,12}?(?:대학교|대학원|대학|고등학교|중학교|초등학교))(?:에|를)?\s*(?:다녀(?!와|왔|올)|다니고\s*있어|다니는데|다닌다|재학|다녀서)/.exec(s);
  if (school) {
    push({ kind: 'school', subject: '학교', value: school[1]!.trim(), confidence: 0.85 });
    return out;
  }

  // 싫어함
  const dis =
    /(.{1,16}?)(?:을|를|은|는)?\s*(?:진짜|정말|엄청|완전|너무|되게|별로)?\s*(?:싫어(?:해|하는데|하거든|하고|함|해요|하지|한다)|싫음|질색(?:이야|이에요|인데)?|(?:별로|그닥|딱히|잘|전혀)\s*안\s*좋아(?:해|하는데|하거든|해요)|좋아하지\s*(?:않아|않는데|않거든|않는\s*편이야)|안\s*좋아해|못\s*(?:먹어|마셔|먹겠어|마시겠어|참아))/.exec(s);
  if (dis) {
    const nb = afterNotBut(dis[1]!);
    const v = cleanValue(nb.value);
    if (v) {
      push({ kind: 'dislike', subject: v, value: v, category: category(v), confidence: 0.8, ...(nb.fix ? { correction: true } : {}) });
      return out;
    }
  }
  // 1인칭 + "~은/는 별로예요"
  const meh = /^(?:나|난|저|전|제가|나는|저는)\s+(.{1,14}?)(?:은|는)\s*(?:별로(?:야|예요|에요|임|입니다|거든|이에요)|그닥이야|싫음)\s*$/.exec(s);
  if (meh) {
    const v = cleanValue(meh[1]!);
    if (v) {
      push({ kind: 'dislike', subject: v, value: v, category: category(v), confidence: 0.7 });
      return out;
    }
  }
  // 좋아함
  const like = /(.{1,18}?)(?:을|를|은|는)?\s*(?:진짜|정말|엄청|완전|너무|되게|아주|굉장히|제일|가장|많이|꽤|더)?\s*(?:진짜|정말|엄청|완전|너무|되게)?\s*(?:더\s*)?좋아(?:해|하는데|하거든|하고|함|합니다|해요|하지|한다|하는\s*편이야|하는\s*편)$/.exec(s) ?? /보다\s*(.{1,12}?)(?:이|가|를|을)?\s*(?:더\s*)?좋아(?:해|함|요)?$/.exec(s) ?? /(.{1,18}?)(?:을|를)\s*(?:즐겨\s*(?:먹어|마셔|들어|봐|해|하는\s*편이야))/.exec(s);
  if (like && !/(?:안|못)\s*좋아/.test(s)) {
    const nb0 = afterNotBut(like[1]!);
    const v0 = cleanValue(nb0.value);
    if (v0) {
      const ger = toGerund(v0);
      if (ger) push({ kind: 'hobby', subject: ger, value: ger, confidence: 0.7 });
      else push({ kind: 'like', subject: v0, value: v0, category: category(v0), confidence: 0.85, ...(nb0.fix ? { correction: true } : {}) });
      return out;
    }
  }
  return out;
}

const DATE_WORDS = /^(오늘|내일|모레|글피|주말|다음|이번)/;

/** 메시지 전체에서 후보를 뽑는다 */
/** "예전에는 X를 좋아했는데 요즘은 Y를 더 좋아해": 문장 분리 전에 한 덩어리로 본다 */
const SHIFT = /(?:예전|전|옛날|어릴\s*때)(?:에는|엔|에)?\s*(.{1,12}?)(?:을|를|은|는)?\s*좋아했(?:는데|지만|어도)\s*(?:요즘|이제|지금|최근)(?:은|는|엔)?\s*(.{1,12}?)(?:을|를|이|가|은|는)?\s*(?:더\s*)?좋아(?:해|하게\s*됐어|하는\s*편이야)?(?=\s|$)/;

export function extractCandidates(text: string, now: number): Candidate[] {
  const out: Candidate[] = [];
  const shift = SHIFT.exec(text.replace(/\s+/g, ' '));
  if (shift && !isNonAssertion(text.replace(/\s+/g, ' ').replace(/[?？]/g, ''), text)) {
    const past = cleanValue(shift[1]!);
    const cur = cleanValue(shift[2]!);
    if (past && cur) return [{ kind: 'like', subject: cur, value: cur, category: category(cur), pastSubject: past, correction: true, confidence: 0.85 }];
  }
  const sentences = splitSentences(text);
  for (const s of sentences) out.push(...extractSentence(s, now));
  // 같은 종류·주제의 중복 제거
  const seen = new Set<string>();
  return out.filter((c) => {
    const k = `${c.kind}:${c.subject}:${c.value}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export const isSecret = (text: string) => SECRET.test(text);
export const isSensitive = (text: string) => PERSONAL.test(text);

const KIND_WORDS: [RegExp, MemoryKind][] = [
  [/생일/, 'birthday'],
  [/이름/, 'name'],
  [/호칭|별명/, 'nickname'],
  [/취미/, 'hobby'],
  [/관심/, 'interest'],
  [/직업|하는\s*일|회사/, 'job'],
  [/학교/, 'school'],
  [/일정|약속|시험|면접|발표|스케줄/, 'schedule'],
  [/계획|여행/, 'plan'],
  [/싫어하는|싫어한다/, 'dislike'],
  [/좋아하는|좋아한다|취향/, 'like'],
];

function kindWord(s: string): MemoryKind | null {
  for (const [re, k] of KIND_WORDS) if (re.test(s)) return k;
  return null;
}

/** 기억 관련 명령(삭제·기억 요청·조회·소유 정정·확인 응답)을 감지한다. 해당 없으면 null */
export function detectIntent(text: string): Intent | null {
  const s = text.trim().replace(/\s+/g, ' ');
  const bare = s.replace(/[~!?.,…ㅋㅎ\s]+$/g, '').trim();
  if (/^(응|어|네|예|그래|맞아|맞아요|좋아|그렇게\s*해|바꿔|바꿔\s*줘|바꿔줘|ㅇㅇ|웅|그럼|응응|오케이|ok)$/i.test(bare)) return { type: 'yes' };
  if (/^(아니|아니야|아냐|아니요|싫어|그대로|그대로\s*둬|바꾸지\s*마|됐어|노노|안\s*바꿔도\s*돼)$/.test(bare)) return { type: 'no' };

  if (/(?:내\s*(?:이야기|얘기|말)가\s*아니|내\s*(?:게|거가)\s*아니|(?:친구|남|걔)(?:의)?\s*(?:이야기|얘기)|내가\s*아니라)/.test(s) && /(그건|그거|방금|아까|그\s*말|이건)/.test(s)) return { type: 'not-mine' };

  const forget = /(기억하지\s*마|기억\s*안\s*해도\s*돼|기억\s*안\s*해도\s*됩니다|잊어\s*(?:줘|줄래|버려|주세요|라)|잊어버려|잊어\s*줘요|지워\s*(?:줘|줄래|버려|주세요)|삭제해\s*(?:줘|줄래|주세요)|그만\s*기억|기억에서\s*(?:지워|빼)|기억\s*지워)/.test(s);
  if (forget) {
    const recent = /(그거|그건|그걸|방금|아까|이거|이건|이걸|그\s*얘기|그\s*이야기)/.test(s);
    const all = /(전부|모두|다\s|다$|싹|전체)/.test(s);
    const kind = kindWord(s);
    // 종류·값 단어: "커피 기억하지 마" 처럼 기억 요청 어미 앞의 명사
    const lead = s.replace(/(기억하지\s*마.*|기억\s*안.*|잊어.*|지워.*|삭제해.*|그만\s*기억.*|기억에서.*|기억\s*지워.*)$/, '').replace(/(?:내|나의|제)\s*/g, '').replace(/(?:은|는|을|를|이|가|도|좀)\s*$/, '').trim();
    const term = !recent && !kind && lead && lead.length <= 12 && !/^(그|이|저)\b/.test(lead) ? lead : null;
    return { type: 'forget', target: { kind, term, recent, all } };
  }

  const remember = /(기억해\s*(?:줘|줄래|주세요|둬|두세요|라|줘요|놔|놓아)|기억\s*좀\s*해|잊지\s*마(?:라)?|잊지\s*말아|메모해\s*(?:줘|둬|줘요)|꼭\s*기억|기억해\s*주라|기억해\s*주면)/.test(s);
  if (remember && !/(기억해\?|기억해\s*줄래\?)$/.test(s)) {
    const inline = s
      .replace(/(?:이건|이거|이거는|이것은|그건|그거|이것)\s*(?:꼭\s*)?(?:기억해|잊지|기억\s*좀).*$/, '')
      .replace(/\s*(?:꼭\s*)?(?:기억해\s*(?:줘|줄래|주세요|둬|두세요|라|줘요|놔|놓아|주라|주면.*)|기억\s*좀\s*해.*|잊지\s*마(?:라)?|잊지\s*말아.*|메모해\s*(?:줘|둬|줘요))[\s~!.]*$/, '')
      .replace(/[.!~,\s]+$/g, '')
      .trim();
    // "이건 기억해 줘. 나 요즘 …"처럼 요청 뒤에 내용이 이어지면 그 내용을 기억한다
    const m = /(?:기억해\s*(?:줘|줄래|주세요|둬|두세요|라|줘요|놔|놓아|주라)|기억\s*좀\s*해|잊지\s*마(?:라)?|잊지\s*말아|메모해\s*(?:줘|둬|줘요))[\s.!~,]+(.{2,})$/.exec(s);
    const trailing = m ? m[1]!.trim().replace(/[.!~,\s]+$/g, '') : '';
    const pick = inline.length >= 2 ? inline : trailing.length >= 2 ? trailing : null;
    return { type: 'remember', inline: pick };
  }

  // 조회
  const asking = /(?:\?|？|기억해\s*$|기억나|기억하(?:니|냐|지|고\s*있어|고\s*있니)|있다고\s*했|하기로\s*했|가기로\s*했|알아\??$|말해\s*(?:봐|줘)|알려\s*줘|뭐(?:야|였지|라고|지|더라)|언제(?:야|지|였지)|뭘|뭐\s*좋아|어떤)/.test(s);
  if (asking) {
    if (/(아까|방금|조금\s*전)\s*(?:말한|말했던|얘기한|이야기한|알려준|한)\s*(?:거|것|얘기|이야기|말)/.test(s)) return { type: 'query', query: { kind: 'recent' } };
    if (/(?:나에\s*(?:대해|관해)|내\s*(?:정보|얘기|이야기))\s*(?:뭐|뭘|무엇|아는|알고|알려|말해|기억)/.test(s) || /(?:내가|제가)\s*(?:알려\s*준|말해\s*준|말한|얘기한)\s*(?:거|것|건|걸).*(?:기억|알|뭐)/.test(s) || /기억하는\s*(?:거|것|걸|게|내용).*(?:알려|말해|뭐)/.test(s)) return { type: 'query', query: { kind: 'all' } };
    if (/(?:내|나의|제)\s*(?:이름|성함)/.test(s) || /나\s*(?:이름|누구)/.test(s)) return { type: 'query', query: { kind: 'name' } };
    if (/(?:내|나의|제)\s*생일/.test(s)) return { type: 'query', query: { kind: 'birthday' } };
    if (/(?:내|나의|제)\s*취미/.test(s)) return { type: 'query', query: { kind: 'hobby' } };
    if (/(?:내|나의|제)\s*(?:직업|하는\s*일)/.test(s)) return { type: 'query', query: { kind: 'job' } };
    if (/(?:내|나의|제)\s*(?:일정|스케줄|약속|시험|면접)|(?:다음|앞으로의?)\s*일정|(?:내가|나)\s*(?:.{0,10}?)(?:뭐|무슨\s*일|뭘)\s*(?:있다고|하기로|가기로|하려고)|있다고\s*했(?:었)?(?:나|지|었지)|하기로\s*했(?:었)?(?:나|지)/.test(s)) return { type: 'query', query: { kind: 'schedule' } };
    // "내 고향이 어디라고 했지?"처럼 사용자 자신의 정보를 묻는 말: 캐릭터 자신의 정보를 묻는 패턴이 가로채지 않도록 조회로 처리한다(없으면 "못 들었어요")
    const own = /^(?:그럼\s*|그러면\s*)?(?:내|나의|제)\s+([가-힣A-Za-z]{1,8}?)(?:은|는|이|가|도)?\s*(?:뭐|뭘|무엇|어디|언제|누구|뭐라고|어디라고|언제라고|누구라고|어땠|어떻게|몇)/.exec(s);
    if (own && !/^(?:이름|성함|생일|취미|직업|일정|스케줄|약속|시험|면접|취향)$/.test(own[1]!)) return { type: 'query', query: { kind: 'term', term: own[1]! } };
    const term = /^(?:내가\s*|나\s*)?(.{1,12}?)\s*(?:얘기|이야기|건|거|것|일)?\s*(?:은|는|도)?\s*(?:기억해|기억나|기억하니|기억하고\s*있어)\??$/.exec(s.replace(/[?？!~.]+$/g, ''));
    if (term && !/^(?:아까|방금|내|나|내가|이거|그거|저거|이것|그것)$/.test(term[1]!.trim()) && term[1]!.trim().length >= 2) return { type: 'query', query: { kind: 'term', term: term[1]!.trim() } };
    if (/(?:내가|나\s*|제가)\s*(?:뭘?|무엇을?|뭐)\s*(?:좋아한다고|좋아하(?:지|더라|는지|는\s*게)|좋아했)|(?:내|나의)\s*(?:취향|좋아하는)|나\s*뭐\s*좋아/.test(s)) return { type: 'query', query: { kind: 'likes' } };
    if (/(?:내가|나\s*|제가)\s*(?:뭘?|뭐|무엇을?)\s*(?:싫어한다고|싫어하(?:지|더라|는지)|싫어했)|(?:내가|나)\s*싫어하는/.test(s)) return { type: 'query', query: { kind: 'dislikes' } };
  }
  return null;
}
