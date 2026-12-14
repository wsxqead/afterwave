/** 입력 정규화: 유니코드 정규화, 소문자, 웃음/울음 표기·문장부호 제거, 반복 글자 축약, 공백 정리 */
export function normalize(input: string): string {
  // NFKC가 호환 자모(ㅋ)를 초성 자모로 바꾸기 전에 웃음/울음 표기를 먼저 제거한다
  let t = input.replace(/[ㅋㅎ]{2,}/g, ' ').replace(/[ㅠㅜ]{2,}/g, ' ');
  t = t.normalize('NFKC').toLowerCase();
  t = t.replace(/[~!?.,…·'"“”‘’()[\]{}<>:;\-_/\\*+=^%$#@&|`]+/g, ' ');
  t = t.replace(/(.)\1{2,}/g, '$1'); // "하이이이이" → "하이"
  return t.replace(/\s+/g, ' ').trim();
}

export const compact = (normalized: string): string => normalized.replace(/\s+/g, '');

function bigrams(s: string): string[] {
  if (s.length < 2) return s ? [s] : [];
  const out: string[] = [];
  for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
  return out;
}

/** 단어 끝의 흔한 서술/요청 어미(해줘·해·야 등)를 떼어 내용어 위주로 비교한다. (형태소 분석이 아닌 단순 규칙) */
const ENDINGS = /(해\s?줄래|해\s?주세요|알려\s?줘|해\s?줘|해\s?봐|할래|어때|이에요|예요|이야|해요|해|야|요)$/;
export function stripEndings(normalized: string): string {
  return normalized
    .split(' ')
    .map((w) => {
      const s = w.replace(ENDINGS, '');
      return s.length >= 2 ? s : w;
    })
    .join(' ');
}

/** 공백 제거한 두 문자열의 문자 bigram Dice 계수 (0~1). 어미를 뗀 내용어 기준으로 비교한다. */
export function similarity(a: string, b: string): number {
  if (compact(a) === compact(b)) return compact(a) ? 1 : 0;
  const x = compact(stripEndings(a));
  const y = compact(stripEndings(b));
  if (!x || !y) return 0;
  if (x === y) return 1;
  const A = bigrams(x);
  const B = bigrams(y);
  const counts = new Map<string, number>();
  for (const g of B) counts.set(g, (counts.get(g) ?? 0) + 1);
  let overlap = 0;
  for (const g of A) {
    const c = counts.get(g) ?? 0;
    if (c > 0) {
      overlap++;
      counts.set(g, c - 1);
    }
  }
  return (2 * overlap) / (A.length + B.length);
}

/** 부정 표현 포함 여부: 독립된 "안/못" 또는 "~지 않/못", "않아", "아니", "없어" 등 */
export function hasNegation(normalized: string): boolean {
  if (/(^|\s)(안|못)(\s|$)/.test(normalized)) return true;
  return /(지\s?(않|못|마(?!음))|않(아|았|는|을|겠|네|다)|아니(야|에요|다|거든|라)|없(어|네|다|는))/.test(normalized);
}

/** 키워드가 부정되었는지: 바로 앞 토큰이 안/못이거나, 뒤쪽에 "~지 않/못"이 따라오는 경우 */
export function isNegatedAt(normalized: string, index: number, length: number): boolean {
  const before = normalized.slice(0, index).trimEnd();
  if (/(^|\s)(안|못)$/.test(before)) return true;
  const after = normalized.slice(index + length);
  // "가기 싫은 건 아니야" 같은 '~건 아니다' 부정, "추천하지 마" 같은 금지도 부정으로 본다
  if (/^[가-힣]{0,2}\s*(건|게|거|것)\s*(은\s*)?아니/.test(after) || /^[가-힣]{0,3}\s*지\s*마(?!음)/.test(after)) return true;
  return /^[가-힣]{0,3}\s*(지\s*)?(않|못\s)/.test(after) || /^[가-힣]{0,3}\s*지\s*못/.test(after);
}

/** 질문 형태 여부 (원문 기준). 매칭 실패 시 "모르는 정보" 응답을 고르는 데 쓴다. */
export function looksLikeQuestion(raw: string): boolean {
  return /\?|？/.test(raw) || /(뭐야|뭐지|뭔데|뭐해|누구|왜|어디|언제|어떻게|얼마|알아|몰라|맞아\s*$|인가요|일까)/.test(raw);
}

/** "내 이름은 철수야", "저는 민지라고 해요" 형태에서 이름 추출. 실패하면 null. */
export function extractUserName(raw: string): string | null {
  if (looksLikeQuestion(raw)) return null; // "이름이 뭐야?"를 이름 소개로 오인하지 않는다
  const t = raw
    .normalize('NFKC')
    .replace(/[~!?.,…]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const r1 = /이름(?:은|이|을)?\s*([가-힣A-Za-z0-9]{1,8}?)\s*(?:이?야|이에요|예요|입니다|이라고|라고|이고|임)?\s*$/.exec(t);
  if (r1) return r1[1]!;
  const r2 = /(?:저는|나는|난|전)\s*([가-힣A-Za-z0-9]{1,8}?)\s*(?:이?라고\s*(?:해요|해|합니다|불러\s*(?:줘|주세요)?|불러요))/.exec(t);
  return r2 ? r2[1]! : null;
}

/** 점수 계산에서 내용어로 세지 않는 군말·대명사(특정 캐릭터와 무관한 일반 한국어) */
const FILLER = new Set(['혹시', '좀', '진짜', '정말', '너무', '그냥', '막', '되게', '완전', '아', '어', '음', '나', '난', '내', '저', '전', '제', '너', '넌', '네가', '니가', '우리', '그리고', '근데', '그런데', '아니', '약간']);
const PARTICLE_TAIL = /(에서는|으로는|이랑|한테|에게|으로|에서|랑|은|는|이|가|을|를|에|와|과|도|만|의|로|야|아|요|죠|네)$/;
/** 입력에서 조사·군말을 뺀 내용어의 글자 수와 어절 수. 키워드 커버리지의 분모로 쓴다(호칭·부사 때문에 점수가 깎이지 않게). */
export function contentStats(normalized: string): { chars: number; tokens: number } {
  let chars = 0;
  let tokens = 0;
  for (const t of normalized.split(' ')) {
    if (!t || FILLER.has(t)) continue;
    const stem = t.length > 2 ? t.replace(PARTICLE_TAIL, '') : t;
    chars += stem.length;
    tokens++;
  }
  return { chars, tokens };
}
