import { compact, hasNegation, looksLikeQuestion, normalize } from './normalize';
import { detectStates } from './states';

/**
 * 발화의 구조적 특징(시제·답변 유형·질문 여부)과 절 분리. 형태소 분석이 아닌 단순 규칙이며,
 * 확실하지 않으면 해당 특징을 켜지 않는다(임의로 상황을 단정하지 않기 위해).
 */
export interface Traits {
  /** 질문 형태 */
  question: boolean;
  /** 요청·희망 형태 (추천해 줘, 쉬고 싶어, 뭐 먹을까 …) */
  request: boolean;
  /** 바람 표현(~싶어). 서술로도, 절 분리에서는 요청으로도 취급된다 */
  desire: boolean;
  /** 질문도 요청도 아닌 서술 */
  statement: boolean;
  negated: boolean;
  /** 과거 어미(았/었/했 …) */
  past: boolean;
  /** 어제·아까 등 지금과 분리된 과거를 가리키는 표현이 있음 */
  pastRef: boolean;
  progressive: boolean;
  future: boolean;
  /** 사용자가 아닌 제3자(친구·가족 등)의 이야기 */
  third: boolean;
  /** 일정·예정(내일, 시험이 있음 …) 표현 */
  upcoming: boolean;
  /** 짧은 후속 질문·반응 유형 */
  why: boolean;
  really: boolean;
  thenWhat: boolean;
  which: boolean;
  metoo: boolean;
  disagree: boolean;
  agreeSeek: boolean;
  /** "~좋아해/좋더라" 같은 자기 취향 서술 */
  preference: boolean;
  like: boolean;
  dislike: boolean;
  /** 이유·원인을 말하는 서술 (~해서, ~때문에, ~거든) */
  cause: boolean;
  /** 짧은 답변 유형 */
  yes: boolean;
  no: boolean;
  unsure: boolean;
  askBack: boolean;
  ack: boolean;
  dismiss: boolean;
  /** 말의 대상이 사용자가 아니라 에이메스 자신("너 피곤해?", "에이메스는 졸려 보여"). 사용자 상태 패턴과 혼동하지 않기 위한 표지 */
  aboutChar: boolean;
  /** 예/아니오로 답할 수 있는 질문(의문사 없음) */
  yesno: boolean;
  /** 작별·취침 인사("잘 자요", "이제 가볼게요"). 같은 문장의 "즐거웠어요" 같은 말을 감정 보고로 읽지 않기 위한 표지(Phase 5-A) */
  farewell: boolean;
}

const jong = (ch: string): number => {
  const c = ch.charCodeAt(0) - 0xac00;
  return c < 0 || c > 11171 ? -1 : c % 28;
};

/** 과거 어미: 받침 ㅆ(았·었·였·했·갔·왔 …). "있"(현재)과 "겠"(추측·미래)은 제외한다. */
export function hasPastMarker(norm: string): boolean {
  // '밌'은 "재밌다"의 어간이다("재밌어"를 과거로 읽지 않는다). 과거는 "재밌었다"의 '었'으로 잡힌다.
  for (const ch of norm) if (jong(ch) === 20 && ch !== '있' && ch !== '겠' && ch !== '밌') return true;
  return false;
}

const PAST_REF = /(어제|그제|그저께|아까|예전|옛날|그때|지난|며칠 전|전에|어렸을|작년|아까는)/;

export function hasFutureMarker(norm: string): boolean {
  if (/(할게|갈게|볼게|먹을게|할래|하려고|려고|이따|나중에|내일|모레|다음에|곧 |해야|예정)/.test(norm)) return true;
  for (const m of norm.matchAll(/([가-힣])\s?거(야|예요|에요|든|지)?(\s|$)/g)) if (jong(m[1]!) === 8) return true;
  return false;
}

const PROGRESSIVE = /(하고\s?있|고\s?있(어|는|다)|는\s?중|중이야|중이에요|중이라)/;

const YES = /^(응|웅|네|넵|예|어|맞아|맞아요|그래|그래요|그렇지|좋아|좋아요|좋지|당연하지|물론이지|물론|그럼|오케이|ok|ㅇㅇ|응 맞아|네 맞아요|응 그래|응 좋아)$/;
const NO = /^(아니|아니요|아뇨|아냐|아니야|아니에요|싫어|싫어요|별로|별로야|별로예요|아직|아직 아니야|안 했어|안 먹었어|ㄴㄴ)$/;
const UNSURE = /^(글쎄|글쎄요|모르겠어|모르겠어요|잘 모르겠어|잘 모르겠어요|몰라|몰라요|아직 모르겠어|생각 중이야|생각중이야|생각 중이에요|음|흠|글쎄 모르겠네|아직 생각 중이야|아직 생각중이야)$/;
const ASKBACK = /^(너는|넌|너는 어때|넌 어때|너는 어떤데|넌 어떤데|너는요|그럼 너는|그러는 너는|너도|너는 뭐해|넌 뭐 해|너는 어땠어|넌 어땠어)$/;
const ACK = /^(헐\s?대박|와\s?대박|오\s?대박|그렇구나|아 그렇구나|그렇군요|아 그렇군요|아 그래|오 그래|그렇네|그렇네요|알겠어|알겠어요|알았어|아하|오호|헐|와|오|대박|오 신기하네|오 신기하다|와 신기하다|신기하네|신기하다|그랬구나|아 그랬구나)$/;
const RELUCTANT = /(말하기\s?(좀\s?)?(그래|싫어|어려워|곤란)|말하고\s?싶지\s?않)/;
const DISMISS = /^(됐어|됐어요|아니야 됐어|별거 아니야|별거 아니에요|별거 아냐|아무것도 아니야|아무것도 아냐|그냥 해본 말이야|신경 쓰지 마|신경 쓰지 마요|아무 일도 없어)$/;

const THIRD = /(내\s?친구|친구가|친구는|친구도|동생이|누나가|언니가|형이|오빠가|엄마가|아빠가|부모님이|동료가|선배가|후배가|걔가|그 사람이|그 애가|남자친구가|여자친구가|애인이)/;
const EVENT_UPCOMING = /(시험|면접|발표|대회|공연|미팅|마감)(이야|인데|이라|이 있|을 앞|이 곧|\s*전)/;
const NEVER = /(?!)/;
const WHY = /^((너|넌|너는)\s)?(왜|어째서|이유가)(\s?\S+){0,4}$/;
const REALLY = /^(정말|진짜|정말요|진짜로|정말이야|진짜야|정말이에요|진짜예요|진짜 그래|정말 그래)$/;
const THEN = /^(그래서|그래서요|그래서 뭐|그래서 어떻게 됐어|그 다음엔|그다음엔)$/;
const WHICH = /^(어떤 거|어떤 거야|어떤 건데|어떤 걸로|무슨 음식|무슨 노래|뭘로|뭐로)$/;
const METOO = /^(나도|저도|저도요|나도 그래|나도야|나도 그런데)$/;
const DISAGREE = /^(아닌데|아니던데|그게 아닌데|아닌 것 같은데|그게 아닌 것 같은데|그건 아닌데|아닌데요)$/;
const AGREE_SEEK = /^(그치|그렇지|그쵸|맞지|그치 않아|그렇지 않아)$/;
const PREFERENCE = /(좋아해|좋아하는 편|좋더라|제일 좋아|좋아한다|가 좋아요|이 좋아요|를 좋아|을 좋아|좋아요)|^(난|나는|저는|전)\s.*좋(아|다)$/;
const QUESTION_WORDS = /(뭐\s?(했|해|하|먹|할|야|지)|뭐라고\s?(했|말했|그랬)|어땠|어때|어떡|어떻게|누구|어디|언제|왜|몇)/;
const LIKE = /^((그거|그게|그건|그걸로|그 분위기|그 메뉴)\s)?(좋아|좋지|좋네|좋은데|좋다|좋겠다|좋겠네|하자|할래|콜|오케이|ok)$/;
const DISLIKE = /^((그거|그게|그건|그 분위기|그 메뉴)\s)?(싫어|싫은데|별로|별로야|별로네|별로다|싫다)$|^(다른 거|다른 건|다른 걸로|다른 분위기로)$/;

const REQUEST = /(까요?$|까$|줘요?$|줄래|주세요|해봐|해 봐|할래|뭐 (먹|하|볼|들)|추천|알려|말해 |어때$|어떻게|(줄|해\s?줄|들어\s?줄|응원해\s?줄)\s?거(죠|지|야|예요|에요)?$)/;
/** 작별·취침 인사. 문장 끝이 작별이거나 "잘 자"·"가 볼게"처럼 떠나겠다는 말일 때만 켠다. */
const FAREWELL = /(잘\s?자(요|라)?($|\s)|굿\s?나잇|좋은\s?꿈|안녕히\s?(계세요|가세요|주무세요)|잘\s?가(요)?$|(다음에|내일|이따|나중에)\s?(또\s?)?(봐|봬|봐요|봬요|보자|만나|얘기|이야기)|이만\s?(갈게|가볼게|가 볼게|자러|쉴게|가요)|((먼저|이제|슬슬|그만)\s?)(정말\s?)?(가\s?볼게|가볼게|갈게|가야|자러|잘게|들어갈게|들어가 볼게|들어가볼게)|자러\s?(갈게|가요|가야|간다)|바이바이|^(바이|빠이)(\s|$)|가\s?볼게요?$)/;
/** "쉬고 싶어", "울고 싶어" 같은 바람·감정 서술(요청이 아니라 상태 서술로도 쓰인다) */
const DESIRE = /(싶어|싶다|싶은데|싶네)/;

const WH = /(뭐|뭘|무엇|무슨|어디|언제|누구|누가|왜|어떻게|어떤|어느|몇|얼마|어때|어떡|어째)/;
const PRON = /(^|\s)(너|넌|너는|너도|네가|니가|너가)(\s|$)/;
/** 캐릭터를 부르는 이름(callNames)으로 만든 정규식. 이름 목록이 같으면 재사용한다. 이름은 캐릭터 콘텐츠가 정하며 엔진은 모른다. */
const nameRegexCache = new Map<string, { p: RegExp; bare: RegExp } | null>();
function nameRegexes(names: readonly string[]) {
  const key = names.join('|');
  if (!nameRegexCache.has(key)) {
    const alt = names.filter(Boolean).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    nameRegexCache.set(key, alt ? { p: new RegExp(`(?:${alt})(는|도|가|한테)(\\s|$)`), bare: new RegExp(`(^|\\s)(?:${alt})(\\s|$)`) } : null);
  }
  return nameRegexCache.get(key)!;
}
const FIRST = /(^|\s)(나|난|내|저|전|제|나는|나도|저는|저도|우리)(\s|$)/;

/** names: 사용자가 이 캐릭터를 부를 때 쓰는 이름(없으면 2인칭 대명사만으로 "캐릭터 자신에 대한 말"을 판단) */
export function analyzeTraits(raw: string, names: readonly string[] = []): Traits {
  const norm = normalize(raw);
  const nm = nameRegexes(names);
  const NAME_P = nm?.p ?? NEVER;
  const NAME_BARE = nm?.bare ?? NEVER;
  const question = looksLikeQuestion(raw.replace(/왜냐(면|하면)|얼마\s?(안|되지)/g, '')) || /(까|나요|까요|냐)$/.test(norm) || QUESTION_WORDS.test(norm.replace(/왜냐(면|하면)/g, ''));
  const request = REQUEST.test(norm) && !/(싫어|싶지 않|싶진 않)/.test(norm);
  const desire = DESIRE.test(norm) && !/(싫어|싶지 않|싶진 않)/.test(norm);
  const c = compact(norm);
  const short = c.length <= 12;
  const rawLow = raw.trim().toLowerCase();
  const laughOnly = /^[ㅋㅎㅠㅜ~.!\s]+$/.test(rawLow);
  const is = (re: RegExp) => short && (re.test(norm) || re.test(rawLow));
  return {
    question,
    request,
    desire,
    statement: !question && !request,
    negated: hasNegation(norm),
    past: hasPastMarker(norm),
    pastRef: PAST_REF.test(norm),
    progressive: PROGRESSIVE.test(norm),
    future: hasFutureMarker(norm),
    third: THIRD.test(norm),
    upcoming: (hasFutureMarker(norm) && !hasPastMarker(norm)) || EVENT_UPCOMING.test(norm),
    why: is(WHY),
    really: is(REALLY) || /^(그래|그래요|그렇대|그런가|진짜|정말)\s*[?？]$/.test(rawLow),
    thenWhat: is(THEN),
    which: is(WHICH),
    metoo: is(METOO),
    disagree: is(DISAGREE),
    agreeSeek: is(AGREE_SEEK) || /^(그치|그렇지|맞지)\s*[?？]$/.test(rawLow),
    preference: PREFERENCE.test(norm) && !/(너|네가)/.test(norm) && !(looksLikeQuestion(raw) || /(까|나요|냐)$/.test(norm)),
    like: is(LIKE),
    dislike: is(DISLIKE),
    cause: /(때문에?|해서|라서|니까|거든|서 그래|그래서 그|왜냐|바람에|탓)/.test(norm),
    yes: is(YES),
    no: is(NO),
    unsure: is(UNSURE),
    askBack: is(ASKBACK),
    ack: laughOnly || is(ACK),
    dismiss: is(DISMISS) || RELUCTANT.test(norm),
    // 2인칭이 주어인 질문, 또는 1인칭 없이 2인칭 주어로 시작하는 서술("너 피곤해 보여")
    // 2인칭 주어가 생략된 예/아니오 상태 질문("혹시 지금 아픈 데 있어요?", "피곤해?")도 상대(캐릭터)에게 묻는 말이다
    aboutChar: question
      ? PRON.test(norm) || NAME_P.test(norm) || NAME_BARE.test(norm) || (!WH.test(norm) && !FIRST.test(norm) && detectStates(norm).size > 0)
      : (PRON.test(norm) || NAME_P.test(norm)) && !FIRST.test(norm),
    yesno: question && !WH.test(norm),
    farewell: FAREWELL.test(norm) && !question,
  };
}

/** 직전 캐릭터 응답이 사용자의 대답을 기다리는 형태인가 ("?" 또는 "…해 줘요/들려줘요" 같은 요청으로 끝남) */
export function endsWithPrompt(text: string | undefined): boolean {
  if (!text) return false;
  const last = text.trim().split(/(?<=[.!?])\s+/).pop() ?? '';
  if (/[?？]/.test(last)) return true;
  return /(줘요|줄래요|들려줘요|알려 줘요|말해 봐요|말해 줘요|얘기해 줘요|해 봐요)[!~.\s]*$/.test(last.trim());
}

export interface Clause {
  text: string;
  role: 'request' | 'statement';
  /** "아까는 피곤했는데"처럼 지금 상태가 아닌 과거·대비 절 */
  stale: boolean;
}

/** "~ㄴ데" 계열 연결어미(한데·는데·은데·인데). 직전 음절이 받침 ㄴ이어야 한다. */
function isConnective(w: string): boolean {
  if (!w.endsWith('데') || w.length < 3) return false;
  return jong(w[w.length - 2]!) === 4;
}

/** 문장부호와 연결어미(~는데, ~지만)에서 절을 나눈다. 절이 하나뿐이면 길이 1의 배열. 문장이 물음표로 끝나면 마지막 절에 물음표를 유지한다. */
export function splitClauses(raw: string): Clause[] {
  const parts: { text: string; q: boolean }[] = [];
  for (const m of raw.matchAll(/([^.!?？~,，…]+)([.!?？~,，…]*)/g)) {
    const words = m[1]!.trim().split(/\s+/).filter(Boolean);
    const isQ = /[?？]/.test(m[2]!);
    const sentence: { text: string; q: boolean }[] = [];
    let cur: string[] = [];
    for (const w of words) {
      cur.push(w);
      if (w.length >= 3 && (isConnective(w) || /(지만|인데요|는데요)$/.test(w))) {
        sentence.push({ text: cur.join(' '), q: false });
        cur = [];
      }
    }
    if (cur.length) sentence.push({ text: cur.join(' '), q: false });
    if (isQ && sentence.length) sentence[sentence.length - 1]!.q = true;
    parts.push(...sentence);
  }
  // 문장부호 없이 인사·감사·사과로 시작하는 입력("안녕 오늘 날씨 좋네")은 앞의 정형 표현을 한 절로 분리한다.
  if (parts.length === 1) {
    const m = /^(안녕하세요|안녕|하이|헬로|굿모닝|잘\s?자|고마워|고맙습니다|감사합니다|미안해|죄송해요)\s+(.{2,})$/.exec(parts[0]!.text.trim());
    if (m && !parts[0]!.q) parts.splice(0, 1, { text: m[1]!, q: false }, { text: m[2]!, q: false });
  }
  const kept = parts.filter((p) => compact(normalize(p.text)).length >= 2);
  return kept.map((p, i) => {
    const text = p.q ? p.text + '?' : p.text;
    const t = analyzeTraits(text);
    const lastWord = p.text.trim().split(/\s+/).pop() ?? '';
    const connective = i < kept.length - 1 && (isConnective(lastWord) || /지만$/.test(lastWord));
    return { text, role: t.request || t.desire || t.question ? 'request' : 'statement', stale: connective && (t.past || t.pastRef) };
  });
}
