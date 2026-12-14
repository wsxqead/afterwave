import { compact, isNegatedAt } from './normalize';

/**
 * 공통 상태·행동 처리 구조 (Phase 1-5). 형태소 분석이 아니라 어간 목록 + 부정/과거 판정이다.
 * 패턴은 조건 문자열(`state:sleepy`, `state:sleepy-neg`, `act:meal:done`)만 적으면 되고, 엔진 코드를 늘릴 필요가 없다.
 */
export type StateName =
  | 'sleepy'
  | 'tired'
  | 'hungry'
  | 'pain'
  | 'sad'
  | 'joy'
  | 'anxious'
  | 'lonely'
  | 'bored'
  | 'comfy'
  | 'ashamed'
  | 'lowmood'
  | 'touched'
  | 'relieved'
  | 'disappointed'
  | 'stuffy'
  | 'excited'
  | 'lethargic'
  | 'insomnia'
  | 'anger';

const STATE_STEMS: Record<StateName, RegExp> = {
  sleepy: /졸[려리린렸릴립]|졸음|잠이 와|잠 와|잠이 쏟아|눈이 (자꾸 |계속 )?감[겨기]|눈꺼풀|하품/g,
  tired: /피곤|피로|지[쳤쳐친치]|힘들|힘드|힘든|기운이 (하나도 )?(없|안)|기력이|진이 빠|녹초|방전|축 처|몸이 (무거|천근)|골골|뻗었/g,
  hungry: /배고|배가 (너무 |정말 |많이 |진짜 )?고|출출|허기|배에서 소리|꼬르륵/g,
  pain: /아파|아프|아픈|아팠|통증|두통|쑤시|쑤셔|욱신|감기|몸살|열이 나|몸이 안 좋|뻐근|결려|결리|저려|어지러|어지럽|체했|배탈|속쓰림/g,
  sad: /슬퍼|슬프|슬픈|슬펐|울지|울면서|울고 있|속상|눈물|울고 싶|울었|서러|서글|마음이 아/g,
  joy: /기뻐|기쁘|기쁜|행복|신나|신난|즐거|기분이 좋|기분 좋|기분좋|들떠|마음이 가벼|날아갈|가뿐|기분이 최고|기분 최고/g,
  anxious: /불안|걱정|긴장|떨려|떨리|무서|초조|겁나|두려|조마조마|벌벌|식은땀/g,
  lonely: /외로움|외롭|외로|쓸쓸|허전|혼자인 것 같|혼자 남/g,
  bored: /심심|지루|따분|할 게 없|무료해/g,
  comfy: /편안|마음이 편|편해|포근|여유로|느긋|평화로|평온|차분해/g,
  ashamed: /부끄|창피|민망|쪽팔|쥐구멍|얼굴이 (빨개|화끈)/g,
  lowmood: /기분이 (별로|안 좋|꿀꿀|나빠|영 )|기분 (별로|안 좋)|꿀꿀|찜찜|울적|안 풀려/g,
  touched: /감동|울컥|뭉클|찡하|찡했|찡한|먹먹/g,
  relieved: /다행|안심|한시름|마음이 놓|홀가분/g,
  disappointed: /실망|아쉽|아쉬워|허탈/g,
  stuffy: /답답|꽉 막힌|막힌 것/g,
  excited: /설레|설렌|두근|기대돼|기대된/g,
  lethargic: /의욕이 (없|안)|무기력|아무것도 하기 싫|귀찮|재미가 없|재미없|만사|늘어져|손에 안 잡/g,
  // 불면: "잠이 안 와"처럼 부정이 어휘에 들어 있는 상태(부정 판정과 무관하게 긍정 출현으로 센다)
  anger: /화가 (나|치밀|솟)|화나|화났|짜증|열받|열 받|빡치|분노|약 오르|억울/g,
  insomnia: /새벽에 (자꾸 )?(깨|눈이 떠)|중간에 (자꾸 )?깨|자꾸 깨|잠이? 안 ?[와오]|잠이 안 ?온|잠이 안 ?드|잠이 오지|잠을 (통 |도무지 )?(못|안) ?(자|잤|잘)|잠을 설|잠 설|잠 못|뒤척|불면|못 잤|못 자서|못 자겠|잠들지 못|잠들기 힘/g,
};

export interface StateHit {
  /** 부정되지 않은 출현이 있음 */
  pos: boolean;
  /** 부정된 출현이 있음("안 졸려", "졸리지 않아") */
  neg: boolean;
  /** 그 단어가 과거형 어절에 있음("부끄러웠어") */
  past: boolean;
  /** 마지막 출현 위치(여러 상태가 한 문장에 있을 때 나중에 말한 상태를 고르는 데 쓴다) */
  last: number;
}

const isPastWord = (word: string): boolean => [...word].some((ch) => ch !== '있' && ch !== '겠' && (ch.charCodeAt(0) - 0xac00) % 28 === 20 && ch.charCodeAt(0) >= 0xac00);

/** 입력(정규화된 문자열)에서 감지된 상태들. 같은 상태가 부정·긍정으로 모두 나올 수 있다. */
export function detectStates(norm: string): Map<StateName, StateHit> {
  const out = new Map<StateName, StateHit>();
  for (const [name, re] of Object.entries(STATE_STEMS) as [StateName, RegExp][]) {
    for (const m of norm.matchAll(re)) {
      const idx = m.index ?? 0;
      // "마음이 아파"는 신체 통증이 아니라 슬픔
      if (name === 'pain' && /마음이?\s?$/.test(norm.slice(0, idx))) continue;
      const wordEnd = norm.indexOf(' ', idx);
      const wordStart = norm.lastIndexOf(' ', idx) + 1;
      const word = norm.slice(wordStart, wordEnd < 0 ? undefined : wordEnd);
      const hit = out.get(name) ?? { pos: false, neg: false, past: false, last: -1 };
      hit.last = Math.max(hit.last, idx);
      if (isNegatedAt(norm, idx, m[0].length)) hit.neg = true;
      else {
        hit.pos = true;
        if (isPastWord(word)) hit.past = true;
      }
      out.set(name, hit);
    }
  }
  // "통증이 사라졌어", "열이 내렸어" 같은 호전 표현은 통증 부정으로 본다
  if (/(통증|열|두통|몸살|감기).{0,6}(사라졌|내렸|없어졌|나았|가라앉|떨어졌)|다 나았|이제 안 아프/.test(norm)) {
    const h = out.get('pain') ?? { pos: false, neg: false, past: false, last: 0 };
    out.set('pain', { pos: false, neg: true, past: h.past, last: h.last });
  }
  // "기분이 좋진 않아"처럼 기쁨·행복의 부정은 기분이 좋지 않은 상태(lowmood)로 본다
  const joy = out.get('joy');
  if (joy && joy.neg && !joy.pos && !out.get('lowmood')?.pos) out.set('lowmood', { pos: true, neg: false, past: false, last: joy.last });
  return out;
}

export type ActName = 'meal' | 'wash' | 'work';
export type Aspect = 'done' | 'notyet' | 'about' | 'just';

const ACT_STEMS: Record<ActName, RegExp> = {
  meal: /(밥|식사|끼니|야식)|(?<![깨까잃놓놀속])먹(었|은|고|으러|으려|을게|을래|을 거|는|지|어)|(점심|저녁|아침|식사|끼니)(은|을|를)?\s?(아직|거르|굶|놓쳤|해결|챙겼|해치웠)/,
  wash: /씻|샤워|세수|목욕/,
  work: /퇴근|회사야|회사인데|회사에 있|회사에서|야근/,
};

/** 행동의 완료 여부: notyet(아직 안 함) > about(하려는 중) > just(방금) > done(이미 함) */
export function detectAct(norm: string): { act: ActName; aspect: Aspect } | null {
  const c = compact(norm);
  for (const [act, re] of Object.entries(ACT_STEMS) as [ActName, RegExp][]) {
    if (!re.test(norm)) continue;
    const past = [...norm].some((ch) => ch !== '있' && ch !== '겠' && ch.charCodeAt(0) >= 0xac00 && (ch.charCodeAt(0) - 0xac00) % 28 === 20);
    let aspect: Aspect | null = null;
    if (/(^|\s)아직(\s|$|이)|(^|\s)(안|못)\s?(먹|씻|했|샤워|챙)|(먹|씻)지\s?(않|못)|거르|굶|놓쳤/.test(norm)) aspect = 'notyet';
    else if (/려고|려는|려는 참|참이야|야지|할게|먹을게|씻을게|할래|먹을래|씻을래|할 거|먹을 거|씻을 거|할거|먹을거|씻을거/.test(c) || [...c.matchAll(/([가-힣])(게|거)/g)].some((m) => (m[1]!.charCodeAt(0) - 0xac00) % 28 === 8) || /(^|\s)이제\s.*(먹|씻|할|갈)/.test(norm)) aspect = 'about';
    else if (past && /(방금|금방|좀 전에|막\s)/.test(norm)) aspect = 'just';
    else if (past || /퇴근했|씻고 왔|먹고 왔/.test(norm)) aspect = 'done';
    // "야근 중이라 못 가"처럼 아직 일하는 중이면 퇴근 전
    if (act === 'work' && !aspect && /(중이|하고 있|못 가|못 나왔|못 끝)/.test(norm)) aspect = 'notyet';
    // "퇴근했어"는 work·done, "아직 회사야"는 work·notyet
    if (act === 'work' && /아직/.test(norm) && /회사/.test(norm)) aspect = 'notyet';
    // 씻기는 "아직 안 씻었어"도 "이제 씻으려고"와 같은 상태(씻기 전)로 본다
    if (act === 'wash' && aspect === 'notyet') aspect = 'about';
    // 방금 마쳤다는 표현은 식사만 따로 구분하고, 씻기·퇴근은 "이미 함"으로 같이 본다
    if (aspect === 'just' && act !== 'meal') aspect = 'done';
    if (aspect) return { act, aspect };
  }
  return null;
}
